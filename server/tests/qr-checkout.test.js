import { expect, test } from 'vitest'
import { Order } from '../src/models/Order.js'
import { SubOrder } from '../src/models/SubOrder.js'
import { splitFee } from '../src/services/pricing.service.js'
import { S } from './catalog-helpers.js'
import { API } from './checkout-helpers.js'
import { useQrApp } from './qr-helpers.js'

const ctx = useQrApp()
const quote = async (agent, products) => (await agent.post(`${API}/checkout/quote`).send({ items: products.map((p) => ({ product: p.id, variant: p.variants[0].id, qty: 1 })), district: 'Lalitpur' }).expect(200)).body.data

test('the delivery fee is shared without losing a paisa', () => {
  expect(splitFee(10000, 3)).toEqual([3334, 3333, 3333])
  expect(splitFee(0, 2)).toEqual([0, 0])
  expect(splitFee(10000, 0)).toEqual([])
})

test('each shop shows its own QR with its own exact amount', async () => {
  const [a, b, buyer] = [await ctx.qrShop('a@shop.test', 'Shop A'), await ctx.qrShop('b@shop.test', 'Shop B'), await ctx.signUp({ email: 'gita@shop.test' })]
  const products = [await a.add({ price: 100001 }), await b.add({ sku: 'B', price: 50000 })]
  const { shops, total } = await quote(buyer.agent, products)
  expect(shops).toEqual([{ id: a.id, name: 'Thread House', amount: 105001, qr: true }, { id: b.id, name: 'Thread House', amount: 55000, qr: true }])
  expect(shops[0].amount + shops[1].amount).toBe(total)

  const order = await ctx.qrOrder(buyer.agent, products, [a, b])
  expect(order.parts.map((p) => [p.qr.accountName, p.qr.amount, p.qr.canSubmit])).toEqual([['Shop A', 105001, true], ['Shop B', 55000, true]])
  expect(new Set(order.parts.map((p) => p.qr.image)).size).toBe(2)
  expect(order.payment).toMatchObject({ method: 'qr', status: 'pending', canPay: false })
  // It cannot be paid through eSewa or Khalti by going around the website.
  await buyer.agent.post(`${API}/payments/start`).send({ number: order.number, method: 'khalti' }).expect(409)
})

test('a shop without a QR is never offered this way of paying', async () => {
  const [a, b, buyer] = [await ctx.qrShop('a@shop.test'), await ctx.shop('b@shop.test'), await ctx.signUp({ email: 'gita@shop.test' })]
  const [p, q] = [await a.add(), await b.add({ sku: 'B' })]
  expect((await quote(buyer.agent, [p, q])).shops.map((s) => s.qr)).toEqual([true, false])
  await buyer.agent.post(`${API}/orders`).send(ctx.body([[q, 1]], { method: 'qr' })).expect(422)

  // In a mixed bag, the shop without a QR is paid on delivery.
  const order = await ctx.qrOrder(buyer.agent, [p, q], [a])
  expect(order.parts.map((x) => [x.method, x.payment, !!x.qr, x.due])).toEqual([['qr', 'pending', true, 105000], ['cod', 'pay_on_delivery', false, 105000]])
  await ctx.prove(buyer.agent, order, 'TXN-000001', { part: order.parts[1] }).expect(409)
  await b.agent.put(`${S}/orders/${order.number}/status`).send({ status: 'accepted' }).expect(200)
  await a.agent.put(`${S}/orders/${order.number}/status`).send({ status: 'accepted' }).expect(409)
})

test('a QR added or removed during the checkout is noticed', async () => {
  const [a, buyer] = [await ctx.qrShop(), await ctx.signUp({ email: 'gita@shop.test' })]
  const [p, b] = [await a.add(), await ctx.qrShop('b@shop.test')]
  const q = await b.add({ sku: 'B' })
  const send = () => buyer.agent.post(`${API}/orders`).send(ctx.body([[p, 1], [q, 1]], { method: 'qr', qrShops: [a.id, b.id] }))
  await b.agent.delete(`${S}/qr`).expect(200)
  expect((await send().expect(409)).body.error.code).toBe('QR_CHANGED')
  expect(await Order.countDocuments()).toBe(0)
  expect(await SubOrder.countDocuments()).toBe(0)
})
