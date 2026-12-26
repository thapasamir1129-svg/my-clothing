import request from 'supertest'
import { expect, test } from 'vitest'
import { Notification } from '../src/models/Notification.js'
import { Order } from '../src/models/Order.js'
import { PaymentProof } from '../src/models/PaymentProof.js'
import { Product } from '../src/models/Product.js'
import { SubOrder } from '../src/models/SubOrder.js'
import { tidyPayments } from '../src/services/payment.service.js'
import { tidyQr } from '../src/services/qr.service.js'
import { ADMIN, S } from './catalog-helpers.js'
import { API } from './checkout-helpers.js'
import { PNG, useQrApp } from './qr-helpers.js'

const ctx = useQrApp()
const DAY = 24 * 60 * 60 * 1000
const config = () => ctx.app.get('config')
const start = async () => {
  const [a, buyer] = [await ctx.qrShop(), await ctx.signUp({ email: 'gita@shop.test' })]
  const p = await a.add()
  return { a, buyer, p, order: await ctx.qrOrder(buyer.agent, [p], [a]) }
}

test('the order waits for the seller, and only the seller makes it paid', async () => {
  const { a, buyer, order } = await start()
  const { number } = order
  const sent = (await ctx.prove(buyer.agent, order, 'txn-000 001').expect(201)).body.data
  expect(sent.payment.status).toBe('payment_pending_verification')
  expect(sent.parts[0]).toMatchObject({ payment: 'payment_pending_verification', canCancel: false, qr: { transactionId: 'TXN000001', canSubmit: false, image: null } })
  expect(await Notification.countDocuments({ user: a.user.id, link: `/seller/orders/${number}` })).toBe(1)

  // Nothing but the seller's answer changes it: not the jobs, not even after a month, and not the order buttons.
  for (const now of [new Date(), new Date(Date.now() + 30 * DAY)]) { await tidyQr(config(), now); await tidyPayments(config(), now) }
  expect((await a.agent.get(`${S}/orders/${number}`)).body.data).toMatchObject({ status: 'pending', steps: [], payment: { status: 'payment_pending_verification' }, qr: { canConfirm: true, canReject: true, amount: 110000 } })
  for (const status of ['accepted', 'rejected']) await a.agent.put(`${S}/orders/${number}/status`).send({ status }).expect(409)
  await buyer.agent.put(`${API}/orders/${number}/parts/${order.parts[0].id}/cancelled`).expect(409)
  expect((await Order.findOne({ number })).payment.status).toBe('pending')

  expect((await ctx.decide(a, number, 'confirmed')).body.data).toMatchObject({ payment: { status: 'paid', ref: 'TXN000001' }, steps: ['accepted', 'rejected'] })
  expect((await Order.findOne({ number })).payment.status).toBe('paid')
  expect((await buyer.agent.get(`${API}/orders/${number}`)).body.data.payment.status).toBe('paid')
  expect((await ctx.decide(a, number, 'rejected', 'Changed my mind')).status).toBe(409)
  await a.agent.put(`${S}/orders/${number}/status`).send({ status: 'accepted' }).expect(200)
})

test('with two shops, the order is paid only when both have confirmed', async () => {
  const [a, b, buyer] = [await ctx.qrShop('a@shop.test'), await ctx.qrShop('b@shop.test'), await ctx.signUp({ email: 'gita@shop.test' })]
  const order = await ctx.qrOrder(buyer.agent, [await a.add(), await b.add({ sku: 'B' })], [a, b])
  await ctx.prove(buyer.agent, order, 'AAAAAA1').expect(201)
  await ctx.prove(buyer.agent, order, 'BBBBBB1', { part: order.parts[1] }).expect(201)
  // Shop B cannot answer for shop A.
  const { proof } = (await a.agent.get(`${S}/orders/${order.number}`)).body.data.qr
  await b.agent.put(`${S}/orders/${order.number}/payment`).send({ proof, status: 'confirmed' }).expect(409)
  const state = async () => (await buyer.agent.get(`${API}/orders/${order.number}`)).body.data
  await ctx.decide(a, order.number, 'confirmed')
  expect(await state()).toMatchObject({ payment: { status: 'payment_pending_verification' }, parts: [{ payment: 'paid' }, { payment: 'payment_pending_verification' }] })
  await ctx.decide(b, order.number, 'confirmed')
  expect((await state()).payment.status).toBe('paid')
})

test('only that seller can confirm or reject', async () => {
  const { a, buyer, order } = await start()
  await ctx.prove(buyer.agent, order, 'TXN000001').expect(201)
  const [other, admin] = [await ctx.shop('other@shop.test'), await ctx.admin()]
  const { proof } = (await a.agent.get(`${S}/orders/${order.number}`)).body.data.qr
  const url = `${S}/orders/${order.number}/payment`
  await other.agent.put(url).send({ proof, status: 'confirmed' }).expect(404)
  await buyer.agent.put(url).send({ proof, status: 'confirmed' }).expect(403)
  await admin.put(url).send({ proof, status: 'confirmed' }).expect(403)
  await request(ctx.app).put(url).send({ proof, status: 'confirmed' }).expect(401)
  expect((await a.agent.put(url).send({ proof, status: 'rejected' }).expect(422)).body.error.fields).toHaveProperty('note')
  expect((await PaymentProof.findOne()).status).toBe('submitted')
})

test('a transaction ID works once, however it is written, also after a rejection', async () => {
  const { a, buyer, p, order } = await start()
  const other = await ctx.signUp({ email: 'hari@shop.test', phone: '9822222222' })
  const second = await ctx.qrOrder(other.agent, [p], [a])
  await ctx.prove(buyer.agent, order, 'ABC-123 456', { image: PNG }).expect(201)
  const again = await ctx.prove(other.agent, second, 'abc123456', { image: PNG }).expect(409)
  expect(again.body.error).toMatchObject({ code: 'TRANSACTION_USED', fields: { transactionId: expect.any(String) } })
  expect((await SubOrder.findById(second.parts[0].id)).qr.status).toBe('waiting')

  expect((await ctx.decide(a, order.number, 'rejected', 'Not in my account.')).body.data.payment.status).toBe('payment_rejected')
  expect((await ctx.prove(buyer.agent, order, 'ABC123456').expect(409)).body.error.code).toBe('TRANSACTION_USED')
  await ctx.prove(buyer.agent, order, 'short').expect(422)
  await ctx.prove(buyer.agent, order, 'DEF123456').expect(201)
  // Of two orders using the same new ID at the same moment, one wins.
  const third = await ctx.qrOrder(other.agent, [p], [a])
  const both = await Promise.all([ctx.prove(other.agent, second, 'SAME12345'), ctx.prove(other.agent, third, 'SAME12345')])
  expect(both.map((r) => r.status).sort()).toEqual([201, 409])
})

test('a wrong rejection can be corrected, but not on a newer proof the seller has not seen', async () => {
  const { a, buyer, order } = await start()
  await ctx.prove(buyer.agent, order, 'TXN000001').expect(201)
  const { proof } = (await a.agent.get(`${S}/orders/${order.number}`)).body.data.qr
  await ctx.decide(a, order.number, 'rejected', 'Not there.')
  await ctx.prove(buyer.agent, order, 'TXN000002').expect(201)
  await a.agent.put(`${S}/orders/${order.number}/payment`).send({ proof, status: 'confirmed' }).expect(409)
  await ctx.decide(a, order.number, 'rejected', 'Not there.')
  expect((await ctx.decide(a, order.number, 'confirmed')).body.data.payment.status).toBe('paid')
})

test('only the buyer, that seller and admins see the proof', async () => {
  const { a, buyer, order } = await start()
  await ctx.prove(buyer.agent, order, 'TXN000001', { image: PNG }).expect(201)
  const [b, stranger, admin] = [await ctx.qrShop('other@shop.test'), await ctx.signUp({ email: 'hari@shop.test' }), await ctx.admin()]
  const { proof } = (await a.agent.get(`${S}/orders/${order.number}`)).body.data.qr
  const url = `${API}/proofs/${proof}/image`
  for (const agent of [buyer.agent, a.agent, admin]) {
    const res = await agent.get(url).expect(200)
    expect(res.headers).toMatchObject({ 'content-type': 'image/png', 'cache-control': 'private, no-store' })
  }
  await b.agent.get(url).expect(404)
  await stranger.agent.get(url).expect(404)
  await request(ctx.app).get(url).expect(401)
  // The public QR address never sends a screenshot, even to someone who knows its ID.
  await request(ctx.app).get(`${API}/shops/qr/${(await PaymentProof.findOne()).image}`).expect(404)

  await stranger.agent.get(`${API}/orders/${order.number}`).expect(404)
  await b.agent.get(`${S}/orders/${order.number}`).expect(404)
  expect((await admin.get(`${ADMIN}/orders/${order.number}`).expect(200)).body.data.parts[0].qr).toMatchObject({ transactionId: 'TXN000001', proof })
  const tracked = (await request(ctx.app).post(`${API}/orders/track`).send({ number: order.number, phone: '9811111111' }).expect(200)).body.data
  expect(JSON.stringify(tracked)).not.toMatch(new RegExp(`TXN000001|${proof}`))
})

test('a guest proves payment with the phone number on the order, and only for guest orders', async () => {
  const { a, p, order } = await start()
  const guest = await ctx.qrOrder(null, [p], [a])
  const send = (body) => request(ctx.app).post(`${API}/orders/guest/proof`).send({ number: guest.number, phone: '9811111111', part: guest.parts[0].id, transactionId: 'GUEST0001', image: PNG, ...body })
  await send({ phone: '9822222222' }).expect(404)
  await send({ number: order.number, part: order.parts[0].id }).expect(404) // belongs to a customer's account
  expect((await send().expect(201)).body.data).toMatchObject({ payment: { status: 'payment_pending_verification' }, parts: [{ qr: { transactionId: '' } }] })
  await ctx.decide(a, guest.number, 'confirmed')
  expect(ctx.sendEmail.mock.calls.at(-1)[0]).toMatchObject({ to: 'gita@shop.test', text: expect.stringContaining('confirmed your payment') })
})

test('unpaid parts are cancelled in time, and a rejection gives the buyer more time', async () => {
  const { a, buyer, p, order } = await start()
  const second = await ctx.qrOrder(buyer.agent, [p], [a])
  await ctx.prove(buyer.agent, second, 'TXN000002').expect(201)
  await SubOrder.updateMany({}, { 'qr.expiresAt': new Date(Date.now() - 1000) })
  expect((await ctx.prove(buyer.agent, order, 'TXN000001').expect(409)).body.error.code).toBe('TOO_LATE')
  await ctx.decide(a, second.number, 'rejected', 'Not there.')
  await tidyQr(config())
  expect((await Order.find().sort({ _id: 1 })).map((o) => o.status)).toEqual(['cancelled', 'pending'])
  expect((await Product.findById(p.id)).variants[0].stock).toBe(2)
})
