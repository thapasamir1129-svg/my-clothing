import { expect, test } from 'vitest'
import { Order } from '../src/models/Order.js'
import { Product } from '../src/models/Product.js'
import { SubOrder } from '../src/models/SubOrder.js'
import { S } from './catalog-helpers.js'
import { API, useCheckoutApp } from './checkout-helpers.js'

const ctx = useCheckoutApp()

test('one checkout makes one order and a part for each shop, takes the stock and empties the bag', async () => {
  const [a, b, buyer] = await Promise.all([ctx.shop('a@shop.test'), ctx.shop('b@shop.test'), ctx.signUp({ email: 'gita@shop.test' })])
  const [p, q] = await Promise.all([a.add(), b.add({ sku: 'B' })])
  await buyer.agent.post(`${API}/cart/items`).send({ product: p.id, variant: p.variants[0].id, qty: 2 }).expect(201)
  const { data } = (await ctx.place(buyer.agent, [[p, 2], [q, 1]]).expect(201)).body
  expect(data).toMatchObject({ number: expect.stringMatching(/^MC-1\d{4}$/), subtotal: 300000, deliveryFee: 10000, total: 310000, payment: { method: 'cod', status: 'pay_on_delivery' }, parts: [{ total: 200000, status: 'pending' }, { total: 100000 }] })
  expect(JSON.stringify(data)).not.toMatch(/commission|"net"/)
  expect((await Product.find().sort({ stock: 1 })).map((x) => x.stock)).toEqual([1, 2])
  expect((await buyer.agent.get(`${API}/cart`)).body.data).toEqual([])
  const seen = (await a.agent.get(`${S}/orders`)).body.data
  expect(seen).toMatchObject([{ number: data.number, total: 200000, commission: 20000 }])
})

test('two buyers want the last items, and only one gets them', async () => {
  const [a, x, y] = await Promise.all([ctx.shop(), ctx.signUp({ email: 'x@shop.test' }), ctx.signUp({ email: 'y@shop.test' })])
  const p = await a.add()
  const both = await Promise.all([x, y].map((b) => ctx.place(b.agent, [[p, 2]])))
  expect(both.map((r) => r.status).sort()).toEqual([201, 409])
  expect(both.find((r) => r.status === 409).body.error.code).toBe('OUT_OF_STOCK')
  expect((await Product.findById(p.id)).stock).toBe(1)
  expect([await Order.countDocuments(), await SubOrder.countDocuments()]).toEqual([1, 1])
})

test('if one item is short, nothing is ordered and no stock is taken', async () => {
  const [a, b, buyer] = await Promise.all([ctx.shop('a@shop.test'), ctx.shop('b@shop.test'), ctx.signUp({ email: 'gita@shop.test' })])
  const [p, q] = await Promise.all([a.add(), b.add({ sku: 'B' })])
  const { error } = (await ctx.place(buyer.agent, [[p, 1], [q, 4]]).expect(409)).body
  expect(error.message).toContain('Only 3')
  expect((await Product.find()).map((x) => x.stock)).toEqual([3, 3])
  expect(await Order.countDocuments()).toBe(0)
})
