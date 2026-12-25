import request from 'supertest'
import { expect, test } from 'vitest'
import { Notification } from '../src/models/Notification.js'
import { Order } from '../src/models/Order.js'
import { Payment } from '../src/models/Payment.js'
import { API } from './checkout-helpers.js'
import { S } from './catalog-helpers.js'
import { usePaymentApp } from './payment-helpers.js'

const ctx = usePaymentApp()
const check = (key) => request(ctx.app).post(`${API}/payments/${key}/check`)
const people = () => Promise.all([ctx.shop(), ctx.signUp({ email: 'gita@shop.test' })])

test('an online order is paid once the provider says so, and only then reaches the shop', async () => {
  const [a, buyer] = await people()
  const p = await a.add()
  const { number, key } = await ctx.payFor(buyer.agent, [p])
  expect(ctx.started[0]).toMatchObject({ name: 'esewa', amount: 110000, number, returnUrl: `http://localhost:5173/payment/${key}` })
  expect((await check(key).expect(200)).body.data).toMatchObject({ result: 'open', order: { payment: { status: 'pending', canPay: true } } })
  await a.agent.put(`${S}/orders/${number}/status`).send({ status: 'accepted' }).expect(409)
  expect(await Notification.countDocuments({ user: a.user.id })).toBe(0)

  ctx.answer = { result: 'paid' }
  // The browser and the background job can ask at the same moment.
  const [{ body }] = await Promise.all([check(key).expect(200), check(key).expect(200)])
  expect(body.data).toMatchObject({ result: 'paid', order: { number } })
  expect(body.data.order).not.toHaveProperty('address')
  expect((await Order.findOne({ number })).payment).toMatchObject({ status: 'paid', method: 'esewa', ref: `T-${key}` })
  expect(await Notification.countDocuments({ user: a.user.id })).toBe(1)
  await a.agent.put(`${S}/orders/${number}/status`).send({ status: 'accepted' }).expect(200)
  expect((await buyer.agent.post(`${API}/payments/start`).send({ number }).expect(409)).body.error.code).toBe('ALREADY_PAID')
})

test('a guest pays with the mobile number on the order, and nobody else can', async () => {
  const [a, other] = await people()
  const p = await a.add()
  const { number } = (await request(ctx.app).post(`${API}/orders/guest`).send(ctx.body([[p, 1]], { method: 'khalti' })).expect(201)).body.data
  const start = (body) => request(ctx.app).post(`${API}/payments/start/guest`).send({ number, ...body })
  await start({ phone: '9822222222' }).expect(404)
  await other.agent.post(`${API}/payments/start`).send({ number }).expect(404)
  expect((await start({ phone: '9811111111' }).expect(201)).body.data.url).toBe('https://khalti.test/pay')
  // A second try can use the other method.
  await start({ phone: '9811111111', method: 'esewa' }).expect(201)
  expect(ctx.started.map((s) => s.name)).toEqual(['khalti', 'esewa'])
})

test('a wrong amount never pays an order', async () => {
  const [a, buyer] = await people()
  const { number, key } = await ctx.payFor(buyer.agent, [await a.add()])
  ctx.answer = { result: 'paid', received: 100 }
  await check(key).expect(200)
  expect((await Order.findOne({ number })).payment.status).toBe('pending')
  expect(await Payment.findOne({ key })).toMatchObject({ status: 'attention', reason: 'amount', received: 100 })
})

test('no second payment starts while the first is unclear', async () => {
  const [a, buyer] = await people()
  const { number, key } = await ctx.payFor(buyer.agent, [await a.add()])
  const again = () => buyer.agent.post(`${API}/payments/start`).send({ number })
  ctx.answer = { result: 'pending' }
  expect((await again().expect(409)).body.error.code).toBe('PAYMENT_PENDING')
  ctx.answer = { result: 'failed' }
  await again().expect(201)
  expect((await Payment.findOne({ key })).status).toBe('failed')
  expect(await Payment.countDocuments()).toBe(2)
})
