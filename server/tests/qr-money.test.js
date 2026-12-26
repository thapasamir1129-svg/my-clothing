import { expect, test } from 'vitest'
import { Commission } from '../src/models/Commission.js'
import { Notification } from '../src/models/Notification.js'
import { ADMIN, S } from './catalog-helpers.js'
import { API } from './checkout-helpers.js'
import { useQrApp } from './qr-helpers.js'

const ctx = useQrApp()
const paid = async (extra = {}) => {
  const [a, buyer, admin] = [await ctx.qrShop(), await ctx.signUp({ email: 'gita@shop.test' }), await ctx.admin()]
  const p = await a.add()
  const order = await ctx.qrOrder(buyer.agent, [p], [a])
  await ctx.prove(buyer.agent, order, 'TXN000001').expect(201)
  if (extra.confirm !== false) await ctx.decide(a, order.number, 'confirmed')
  const step = (status) => a.agent.put(`${S}/orders/${order.number}/status`).send({ status }).expect(200)
  return { a, buyer, admin, p, order, step }
}
const refunds = async (admin) => (await admin.get(`${ADMIN}/refunds`).expect(200)).body.data

test('a shop that was paid directly is not paid again, and owes the commission and delivery fee', async () => {
  const { a, p, step } = await paid()
  for (const status of ['accepted', 'processing', 'shipped', 'delivered']) await step(status)
  // Received 1,100: 900 is its own, 100 is commission and 100 is the delivery fee.
  expect(await Commission.findOne().lean()).toMatchObject({ amount: 10000, net: -20000, direct: 110000 })
  await Commission.updateMany({}, { availableAt: new Date(0) })
  const earnings = async () => (await a.agent.get(`${S}/earnings`).expect(200)).body.data
  expect(await earnings()).toMatchObject({ earned: 90000, available: -20000 })
  expect((await a.agent.post(`${S}/payouts`).expect(409)).body.error.code).toBe('NOTHING_TO_PAY')

  // What it owes comes off its next payout.
  await ctx.order([[p, 1]], { statuses: ['delivered'], at: new Date('2026-01-01') })
  expect((await a.agent.post(`${S}/payouts`).expect(201)).body.data).toMatchObject({ available: 0, payouts: [{ amount: 70000, orders: 2 }] })
})

test('a confirmed payment for a stopped order must be sent back by the shop', async () => {
  const { buyer, admin, order } = await paid()
  const done = (await buyer.agent.put(`${API}/orders/${order.number}/parts/${order.parts[0].id}/cancelled`).expect(200)).body.data
  expect(done.payment.status).toBe('refund_due')
  const [refund] = await refunds(admin)
  expect(refund).toMatchObject({ amount: 110000, method: 'qr', paymentRef: 'TXN000001', sentBy: 'shop', confirmed: true, status: 'refund_due' })
  await admin.put(`${ADMIN}/refunds/${refund.id}/refunded`).send({ reference: 'BACK-1' }).expect(200)
  expect((await buyer.agent.get(`${API}/orders/${order.number}`)).body.data.payment.status).toBe('refunded')
})

test('an admin can stop an order the shop never answered, and the refund says the payment is not confirmed', async () => {
  const { admin, order } = await paid({ confirm: false })
  await admin.put(`${ADMIN}/orders/${order.number}/parts/${order.parts[0].id}/cancelled`).send({ reason: 'No answer from the shop' }).expect(200)
  expect(await refunds(admin)).toMatchObject([{ amount: 110000, sentBy: 'shop', confirmed: false }])
})

test('nothing is due when the buyer never paid', async () => {
  const [a, buyer, admin] = [await ctx.qrShop(), await ctx.signUp({ email: 'gita@shop.test' }), await ctx.admin()]
  const order = await ctx.qrOrder(buyer.agent, [await a.add()], [a])
  await a.agent.put(`${S}/orders/${order.number}/status`).send({ status: 'rejected' }).expect(200)
  expect(await refunds(admin)).toEqual([])
})

test('when a returned item was paid by QR, the shop is told to send the money back', async () => {
  const { a, buyer, admin, order, step } = await paid()
  for (const status of ['accepted', 'processing', 'shipped', 'delivered']) await step(status)
  await buyer.agent.post(`${API}/orders/${order.number}/parts/${order.parts[0].id}/return`).send({ type: 'return', reason: 'Too small' }).expect(201)
  const [request] = (await admin.get(`${ADMIN}/returns`).expect(200)).body.data
  expect(request).toMatchObject({ amount: 100000, sentBy: 'shop' })
  const settle = (body) => admin.put(`${ADMIN}/returns/${request.id}/status`).send(body).expect(200)
  await settle({ status: 'approved' })
  expect((await Notification.findOne({ user: a.user.id }).sort({ _id: -1 })).text).toContain('send back Rs. 1000.00')
  await settle({ status: 'completed', reference: 'BACK-2' })
  expect((await a.agent.get(`${S}/earnings`)).body.data).toMatchObject({ earned: 0, available: 0, waiting: 0 })
})
