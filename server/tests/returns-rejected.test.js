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

test('a rejected request needs a reason and unlocks the shop’s money', async () => {
  const t = await delivered()
  await t.ask('exchange').expect(201)
  const [{ id }] = await t.returns()
  await t.settle(id, { status: 'rejected' }).expect(422)
  await t.settle(id, { status: 'rejected', note: 'It was worn.' }).expect(200)
  await Commission.updateMany({}, { availableAt: new Date(0) })
  expect(await t.earnings()).toMatchObject({ available: 90000 })
  expect((await t.buyer.agent.get(`${API}/returns`)).body.data).toMatchObject([{ status: 'rejected', note: 'It was worn.' }])
})

test('returns close 7 days after delivery', async () => {
  const t = await delivered(new Date(Date.now() - 20 * DAY))
  expect(t.part.canReturn).toBe(false)
  await t.ask().expect(409)
})
