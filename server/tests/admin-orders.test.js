import { expect, test } from 'vitest'
import { AuditLog } from '../src/models/AuditLog.js'
import { Product } from '../src/models/Product.js'
import { SubOrder } from '../src/models/SubOrder.js'
import { ADMIN, S, useOrderApp } from './catalog-helpers.js'

const ctx = useOrderApp()
const cancel = (admin, number, id, reason = 'Out of stock') => admin.put(`${ADMIN}/orders/${number}/parts/${id}/cancelled`).send({ reason })

test('an admin sees whole orders, and can search and filter them', async () => {
  const [admin, a, b] = await Promise.all([ctx.admin(), ctx.shop('a@shop.test'), ctx.shop('b@shop.test')])
  const [p, q] = await Promise.all([a.add(), b.add({ sku: 'B' })])
  await ctx.order([[p, 2], [q, 1]])
  await ctx.order([[q, 1]], { statuses: ['shipped'], address: { name: 'Hari (HR)', phone: '9822222222', line: 'x', city: 'x', district: 'x' } })
  const get = async (query) => (await admin.get(`${ADMIN}/orders?${query}`).expect(200)).body
  const all = await get('')
  expect(all.data.map((o) => [o.number, o.status, o.parts.length, o.total])).toEqual([['MC-2', 'shipped', 1, 110000], ['MC-1', 'pending', 2, 310000]])
  const found = await Promise.all([get('status=shipped'), get('q=hari%20(hr)'), get('q=mc-1'), get('q=.*')])
  expect(found.map((f) => f.data.map((o) => o.number))).toEqual([['MC-2'], ['MC-2'], ['MC-1'], []])
  await a.agent.get(`${ADMIN}/orders`).expect(403)
})

test('cancelling one part returns its stock, tells the shop why and leaves the other shop alone', async () => {
  const [admin, a, b] = await Promise.all([ctx.admin(), ctx.shop('a@shop.test'), ctx.shop('b@shop.test')])
  const [p, q] = await Promise.all([a.add(), b.add({ sku: 'B' })])
  await ctx.order([[p, 2], [q, 1]], { statuses: ['processing', 'shipped'] })
  const [one, two] = (await admin.get(`${ADMIN}/orders/MC-1`)).body.data.parts
  await cancel(admin, 'MC-1', one.id, '').expect(422)
  await cancel(admin, 'MC-9', one.id).expect(404)
  await cancel(admin, 'MC-1', two.id).expect(409) // already shipped
  const { data } = (await cancel(admin, 'MC-1', one.id).expect(200)).body
  expect(data).toMatchObject({ status: 'shipped', parts: [{ status: 'cancelled', cancelReason: 'Out of stock', payment: 'cancelled' }, { status: 'shipped' }] })
  await cancel(admin, 'MC-1', one.id).expect(409)
  expect((await Product.findById(p.id)).stock).toBe(5)
  expect((await a.agent.get(`${S}/orders/MC-1`)).body.data).toMatchObject({ status: 'cancelled', cancelReason: 'Out of stock', steps: [] })
  expect(await AuditLog.countDocuments({ action: 'order.cancelled' })).toBe(1)
})

test('a cancelled online order is refunded once, with the delivery fee on its last part', async () => {
  const [admin, a, b] = await Promise.all([ctx.admin(), ctx.shop('a@shop.test'), ctx.shop('b@shop.test')])
  const [p, q] = await Promise.all([a.add(), b.add({ sku: 'B' })])
  await ctx.order([[p, 1], [q, 1]], { method: 'esewa' })
  for (const { _id } of await SubOrder.find().sort({ _id: 1 })) await cancel(admin, 'MC-1', _id).expect(200)
  const list = async () => (await admin.get(`${ADMIN}/refunds`).expect(200)).body.data
  const due = await list()
  expect(due.map((r) => r.amount).sort()).toEqual([100000, 110000])
  const both = await Promise.all([1, 2].map(() => admin.put(`${ADMIN}/refunds/${due[0].id}/refunded`).send({ reference: 'TX1' })))
  expect(both.map((r) => r.status).sort()).toEqual([200, 409])
  expect((await list()).map((r) => r.status)).toEqual(['refund_due', 'refunded'])
  expect((await admin.get(`${ADMIN}/orders/MC-1`)).body.data).toMatchObject({ status: 'cancelled', payment: { status: 'refund_due' } })
})
