import { expect, test } from 'vitest'
import { Product } from '../src/models/Product.js'
import { S } from './catalog-helpers.js'
import { API, useCheckoutApp } from './checkout-helpers.js'

const ctx = useCheckoutApp()

test('a customer can cancel one shop’s part, and its stock goes back', async () => {
  const [a, b, x] = await Promise.all([ctx.shop('a@shop.test'), ctx.shop('b@shop.test'), ctx.signUp({ email: 'x@shop.test' })])
  const [p, q] = await Promise.all([a.add(), b.add({ sku: 'B' })])
  const { number, parts } = (await ctx.place(x.agent, [[p, 2], [q, 1]]).expect(201)).body.data
  const { data } = (await x.agent.put(`${API}/orders/${number}/parts/${parts[0].id}/cancelled`).expect(200)).body
  expect(data).toMatchObject({ status: 'pending', parts: [{ status: 'cancelled', canCancel: false }, { status: 'pending', canCancel: true }] })
  expect((await Product.findById(p.id)).stock).toBe(3)
  await a.agent.put(`${S}/orders/${number}/status`).send({ status: 'accepted' }).expect(409)
})

test('a customer cannot cancel once the shop prepares the order', async () => {
  const [a, x] = await Promise.all([ctx.shop(), ctx.signUp({ email: 'x@shop.test' })])
  await ctx.order([[await a.add(), 1]], { customer: { _id: x.user.id, email: 'x@shop.test' }, statuses: ['processing'] })
  const { parts } = (await x.agent.get(`${API}/orders/MC-1`).expect(200)).body.data
  await x.agent.put(`${API}/orders/MC-1/parts/${parts[0].id}/cancelled`).expect(409)
})

test('buyer and shop hear about each other’s changes, and reading clears the count', async () => {
  const [a, x] = await Promise.all([ctx.shop(), ctx.signUp({ email: 'x@shop.test' })])
  const p = await a.add()
  const { number } = (await ctx.place(x.agent, [[p, 1]]).expect(201)).body.data
  await a.agent.put(`${S}/orders/${number}/status`).send({ status: 'accepted' }).expect(200)
  const list = async (who) => (await who.agent.get(`${API}/notifications`).expect(200)).body.data.map((n) => n.text)
  expect(await list(x)).toEqual([`Thread House's part of order ${number} is accepted.`, `Order ${number} is placed.`])
  expect(await list(a)).toContain(`New order ${number}.`)
  await x.agent.put(`${API}/notifications/read`).expect(200)
  const unread = async (who) => (await who.agent.get(`${API}/notifications/unread`)).body.data.unread
  expect([await unread(x), await unread(a) > 0]).toEqual([0, true])
})
