import request from 'supertest'
import { expect, test } from 'vitest'
import { Coupon } from '../src/models/Coupon.js'
import { Order } from '../src/models/Order.js'
import { Product } from '../src/models/Product.js'
import { SubOrder } from '../src/models/SubOrder.js'
import { API, useCheckoutApp } from './checkout-helpers.js'

const ctx = useCheckoutApp()

test('sending the same checkout twice makes one order', async () => {
  const [a, buyer] = await Promise.all([ctx.shop(), ctx.signUp({ email: 'gita@shop.test' })])
  const p = await a.add()
  const body = ctx.body([[p, 1]])
  const both = await Promise.all([1, 2].map(() => buyer.agent.post(`${API}/orders`).send(body)))
  expect(both.map((r) => r.status)).toEqual([201, 201])
  expect(both[0].body.data.number).toBe(both[1].body.data.number)
  expect((await Product.findById(p.id)).stock).toBe(2)
  // Someone else's key does not show them this order.
  await request(ctx.app).post(`${API}/orders/guest`).send({ ...body, email: 'thief@shop.test' }).expect(409)
})

test('prices come from the server, and unfinished payment methods are refused', async () => {
  const [a, buyer] = await Promise.all([ctx.shop(), ctx.signUp({ email: 'gita@shop.test' })])
  const p = await a.add()
  expect((await ctx.place(buyer.agent, [[p, 1]], { expectedTotal: 100 }).expect(409)).body.error.code).toBe('PRICE_CHANGED')
  await ctx.place(buyer.agent, [[p, 1]], { method: 'esewa' }).expect(422)
  await ctx.place(a.agent, [[p, 1]]).expect(403)
  await Product.updateOne({ _id: p.id }, { hidden: true })
  await ctx.place(buyer.agent, [[p, 1]]).expect(409)
  expect(await Order.countDocuments()).toBe(0)
})

test('a coupon with one use left works once', async () => {
  const [a, x, y] = await Promise.all([ctx.shop(), ctx.signUp({ email: 'x@shop.test' }), ctx.signUp({ email: 'y@shop.test' })])
  const p = await a.add()
  await Coupon.create({ code: 'ONCE', type: 'percent', value: 10, maxUses: 1 })
  const quote = (await request(ctx.app).post(`${API}/checkout/quote`).send({ items: ctx.body([[p, 1]]).items, code: 'once', district: 'Kaski' }).expect(200)).body.data
  expect(quote).toMatchObject({ discount: 10000, deliveryFee: 20000, total: 110000, coupon: 'ONCE', problems: [] })
  const both = await Promise.all([x, y].map((b) => ctx.place(b.agent, [[p, 1]], { code: 'ONCE', expectedTotal: 100000 })))
  expect(both.map((r) => r.status).sort()).toEqual([201, 409])
  expect((await Coupon.findOne()).used).toBe(1)
  expect(await SubOrder.findOne()).toMatchObject({ platformDiscount: 10000, shopDiscount: 0, commission: 10000, net: 90000 })
})
