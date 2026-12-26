import { expect, test } from 'vitest'
import { Coupon } from '../src/models/Coupon.js'
import { Order } from '../src/models/Order.js'
import { Payment } from '../src/models/Payment.js'
import { Product } from '../src/models/Product.js'
import { SubOrder } from '../src/models/SubOrder.js'
import { settle, tidyPayments } from '../src/services/payment.service.js'
import { API } from './checkout-helpers.js'
import { ADMIN } from './catalog-helpers.js'
import { HOUR, usePaymentApp } from './payment-helpers.js'

const ctx = usePaymentApp()
const stock = async (p) => (await Product.findById(p.id)).stock
const setup = async () => {
  const [a, b, buyer, admin] = await Promise.all([ctx.shop(), ctx.shop('b@shop.test'), ctx.signUp({ email: 'gita@shop.test' }), ctx.admin()])
  const [p, q] = await Promise.all([a.add(), b.add({ sku: 'tee-2' })])
  return { p, q, buyer, admin }
}

test('an unpaid order is cancelled in time, and a late payment is sent back', async () => {
  const { p, q, buyer, admin } = await setup()
  await Coupon.create({ code: 'ONCE', type: 'flat', value: 10000, maxUses: 1 })
  const { number } = await ctx.payFor(buyer.agent, [p, q], { code: 'ONCE', expectedTotal: 200000 })
  await tidyPayments(ctx.config)
  expect(await stock(p)).toBe(2) // still time to pay

  await ctx.runOut(number)
  await tidyPayments(ctx.config)
  expect([await stock(p), await stock(q)]).toEqual([3, 3])
  expect((await Coupon.findOne()).used).toBe(0)
  expect(await Order.findOne({ number })).toMatchObject({ status: 'cancelled', payment: { status: 'failed' } })
  await buyer.agent.post(`${API}/payments/start`).send({ number }).expect(409)

  ctx.answer = { result: 'paid' }
  await tidyPayments(ctx.config, new Date(Date.now() + HOUR))
  expect((await Order.findOne({ number })).payment.status).toBe('paid')
  expect([await stock(p), await stock(q)]).toEqual([3, 3])
  const refunds = (await admin.get(`${ADMIN}/refunds`).expect(200)).body.data
  expect(refunds.map((r) => r.status)).toEqual(['refund_due', 'refund_due'])
  expect(refunds.reduce((sum, r) => sum + r.amount, 0)).toBe(200000) // everything that was paid, with delivery
})

test('the stock is kept while a payment is unclear, or the provider does not answer', async () => {
  const { p, buyer } = await setup()
  const { number } = await ctx.payFor(buyer.agent, [p])
  await ctx.runOut(number)
  for (const answer of [{ result: 'pending' }, () => { throw new Error('offline') }]) {
    ctx.answer = answer
    await tidyPayments(ctx.config, new Date(Date.now() + HOUR))
    expect(await stock(p)).toBe(2)
  }
  await tidyPayments(ctx.config, new Date(Date.now() + 25 * HOUR))
  expect(await stock(p)).toBe(3)
})

test('a part cancelled while the customer was paying is refunded, and the rest goes on', async () => {
  const { p, q, buyer } = await setup()
  const { number, key } = await ctx.payFor(buyer.agent, [p, q])
  const part = await SubOrder.findOne({ number }).sort({ _id: 1 })
  await buyer.agent.put(`${API}/orders/${number}/parts/${part.id}/cancelled`).expect(200)
  ctx.answer = { result: 'paid' }
  await settle(await Payment.findOne({ key }), ctx.config)
  expect(await SubOrder.find({ number }).sort({ _id: 1 }).lean()).toMatchObject([{ refundDue: true, refundAmount: 100000 }, { refundDue: false, status: 'pending' }])
  expect((await Order.findOne({ number })).payment.status).toBe('paid')
})

test('paying twice is noticed, and the second payment is refunded once', async () => {
  const { p, buyer, admin } = await setup()
  const { number } = await ctx.payFor(buyer.agent, [p])
  await buyer.agent.post(`${API}/payments/start`).send({ number, method: 'khalti' }).expect(201)
  ctx.answer = { result: 'paid' }
  await Promise.all((await Payment.find()).map((x) => settle(x, ctx.config)))
  expect((await Payment.find()).map((x) => x.status).sort()).toEqual(['attention', 'paid'])
  expect((await admin.get(`${ADMIN}/stats`).expect(200)).body.data.todo.refunds).toBe(1)
  const [extra] = (await admin.get(`${ADMIN}/payments/attention`).expect(200)).body.data
  expect(extra).toMatchObject({ number, reason: 'duplicate', amount: 110000, status: 'refund_due' })
  await admin.put(`${ADMIN}/payments/${extra.id}/refunded`).send({ reference: 'BANK-1' }).expect(200)
  await admin.put(`${ADMIN}/payments/${extra.id}/refunded`).send({ reference: 'BANK-2' }).expect(409)
  await buyer.agent.get(`${ADMIN}/payments/attention`).expect(403)
})
