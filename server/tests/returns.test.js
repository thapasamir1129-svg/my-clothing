import { expect, test } from 'vitest'
import { Commission } from '../src/models/Commission.js'
import { ADMIN, S } from './catalog-helpers.js'
import { API, useCheckoutApp } from './checkout-helpers.js'

const ctx = useCheckoutApp()
const DAY = 24 * 60 * 60 * 1000

async function delivered(at = new Date()) {
  const [admin, shop, buyer] = await Promise.all([ctx.admin(), ctx.shop(), ctx.signUp({ email: 'gita@shop.test' })])
  const p = await shop.add()
  await ctx.order([[p, 1]], { customer: { _id: buyer.user.id, email: 'gita@shop.test' }, statuses: ['delivered'], at })
  const part = (await buyer.agent.get(`${API}/orders/MC-1`).expect(200)).body.data.parts[0]
  const ask = (type = 'return') => buyer.agent.post(`${API}/orders/MC-1/parts/${part.id}/return`).send({ type, reason: 'Too small' })
  const settle = (id, body) => admin.put(`${ADMIN}/returns/${id}/status`).send(body)
  return { admin, shop, buyer, part, ask, settle, returns: async () => (await admin.get(`${ADMIN}/returns`).expect(200)).body.data, earnings: async () => (await shop.agent.get(`${S}/earnings`).expect(200)).body.data }
}

test('asking for a return locks the shop’s money, and works once', async () => {
  const t = await delivered()
  expect(t.part.canReturn).toBe(true)
  await t.ask().expect(201)
  await t.ask().expect(409)
  await Commission.updateMany({}, { availableAt: new Date(0) })
  expect(await t.earnings()).toMatchObject({ waiting: 90000, available: 0 })
})

test('a refund needs approval and a reference, counts once, and takes the shop’s money back', async () => {
  const t = await delivered()
  await t.ask().expect(201)
  const [{ id }] = await t.returns()
  await t.settle(id, { status: 'completed', reference: 'T1' }).expect(409) // approve first
  await t.settle(id, { status: 'approved' }).expect(200)
  await t.settle(id, { status: 'completed' }).expect(422)
  const both = await Promise.all([1, 2].map(() => t.settle(id, { status: 'completed', reference: 'T1' })))
  expect(both.map((r) => r.status).sort()).toEqual([200, 409])
  expect(await t.earnings()).toMatchObject({ earned: 0, waiting: 0, available: 0 })
  expect((await t.buyer.agent.get(`${API}/orders/MC-1`)).body.data).toMatchObject({ status: 'returned', payment: { status: 'refunded' }, parts: [{ status: 'returned', request: { status: 'completed' } }] })
})
