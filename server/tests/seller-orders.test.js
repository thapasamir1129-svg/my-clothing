import { expect, test } from 'vitest'
import { Commission } from '../src/models/Commission.js'
import { Order } from '../src/models/Order.js'
import { Product } from '../src/models/Product.js'
import { S, useOrderApp } from './catalog-helpers.js'

const ctx = useOrderApp()
const mover = (agent) => (number, status) => agent.put(`${S}/orders/${number}/status`).send({ status })

test('each seller sees and moves only their own part of an order', async () => {
  const [a, b] = await Promise.all([ctx.shop('a@shop.test'), ctx.shop('b@shop.test')])
  const [p, q] = [await a.add(), await b.add({ sku: 'B', name: 'Other shop item' })]
  await ctx.order([[p, 2], [q, 1]])
  await ctx.order([[q, 1]])
  const list = (await a.agent.get(`${S}/orders`).expect(200)).body
  expect(list.total).toBe(1)
  expect(list.data[0]).toMatchObject({ number: 'MC-1', total: 200000, commission: 20000, net: 180000, status: 'pending', steps: ['accepted', 'rejected'], payment: { status: 'pay_on_delivery' }, address: { city: 'Patan' } })
  expect(JSON.stringify(list)).not.toContain('Other shop item')
  await a.agent.get(`${S}/orders/MC-2`).expect(404)
  await mover(a.agent)('MC-2', 'accepted').expect(404)
  await mover(a.agent)('MC-1', 'accepted').expect(200)
  expect((await b.agent.get(`${S}/orders/mc-1`).expect(200)).body.data.status).toBe('pending')
  expect((await Order.findOne({ number: 'MC-1' })).status).toBe('processing')
})

test('orders move one step at a time, and delivery records the commission once', async () => {
  const { agent, add } = await ctx.shop()
  const p = await add()
  await ctx.order([[p, 2]])
  const move = mover(agent)
  await move('MC-1', 'shipped').expect(409)
  await move('MC-1', 'cancelled').expect(422)
  const both = await Promise.all([move('MC-1', 'accepted'), move('MC-1', 'accepted')]) // a double click
  expect(both.map((r) => r.status).sort()).toEqual([200, 409])
  for (const step of ['processing', 'shipped', 'delivered']) await move('MC-1', step).expect(200)
  await move('MC-1', 'rejected').expect(409)
  const { data } = (await agent.get(`${S}/orders/MC-1`)).body
  expect(data).toMatchObject({ payment: { status: 'paid' }, steps: [] })
  expect(data.history.map((h) => h.status)).toEqual(['pending', 'accepted', 'processing', 'shipped', 'delivered'])
  expect(await Commission.find().lean()).toMatchObject([{ rate: 10, amount: 20000, net: 180000, payout: null }])
  expect(await Order.findOne({ number: 'MC-1' })).toMatchObject({ status: 'delivered', payment: { status: 'paid' } })
  expect((await Product.findById(p.id)).sold).toBe(2)
})

test('rejecting returns the stock and marks online payments for a refund', async () => {
  const { agent, add } = await ctx.shop()
  const p = await add()
  await ctx.order([[p, 2]], { method: 'esewa' })
  const { data } = (await mover(agent)('MC-1', 'rejected').expect(200)).body
  expect(data.payment.status).toBe('refund_due')
  const now = await Product.findById(p.id)
  expect([now.stock, now.variants[0].stock]).toEqual([5, 5])
  expect((await Order.findOne({ number: 'MC-1' })).status).toBe('cancelled')
})

test('an online order cannot be accepted before it is paid', async () => {
  const { agent, add } = await ctx.shop()
  await ctx.order([[await add(), 1]], { method: 'khalti', paid: false })
  expect((await mover(agent)('MC-1', 'accepted').expect(409)).body.error.code).toBe('NOT_PAID')
  expect((await agent.get(`${S}/orders?show=active`)).body.total).toBe(1)
  expect((await agent.get(`${S}/orders?show=history`)).body.total).toBe(0)
  await agent.get(`${S}/orders?show=x`).expect(422)
})
