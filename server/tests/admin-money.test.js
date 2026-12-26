import { expect, test } from 'vitest'
import { Commission } from '../src/models/Commission.js'
import { Order } from '../src/models/Order.js'
import { Setting } from '../src/models/Setting.js'
import { ADMIN, S, useOrderApp } from './catalog-helpers.js'

const ctx = useOrderApp()
const ago = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000)
const done = { statuses: ['delivered'], at: ago(30) }

test('a payout is paid once, and rejecting one gives the balance back', async () => {
  const [admin, { agent, add }] = await Promise.all([ctx.admin(), ctx.shop()])
  await ctx.order([[await add(), 1]], done)
  const id = (await agent.post(`${S}/payouts`).expect(201)).body.data.payouts[0].id
  const settle = (to, body) => admin.put(`${ADMIN}/payouts/${to}/status`).send(body)
  await settle(id, { status: 'paid' }).expect(422) // a transfer needs its reference
  await settle(id, { status: 'rejected', note: 'Wrong account' }).expect(200)
  expect((await agent.get(`${S}/earnings`)).body.data).toMatchObject({ available: 90000, payouts: [{ status: 'rejected', note: 'Wrong account' }] })

  const again = (await agent.post(`${S}/payouts`).expect(201)).body.data.payouts[0].id
  const both = await Promise.all([settle(again, { status: 'paid', reference: 'BANK-1' }), settle(again, { status: 'rejected', note: 'x' })])
  expect(both.map((r) => r.status).sort()).toEqual([200, 409])
  const { data } = (await admin.get(`${ADMIN}/payouts`).expect(200)).body
  expect(data).toHaveLength(2)
  expect(data[1]).toMatchObject({ shop: 'Thread House', amount: 90000, status: 'rejected', bank: { accountLast4: '7890' } })
  await agent.get(`${ADMIN}/payouts`).expect(403)
})

test('a paid payout stays out of the balance', async () => {
  const [admin, { agent, add }] = await Promise.all([ctx.admin(), ctx.shop()])
  await ctx.order([[await add(), 1]], done)
  const id = (await agent.post(`${S}/payouts`)).body.data.payouts[0].id
  await admin.put(`${ADMIN}/payouts/${id}/status`).send({ status: 'paid', reference: 'BANK-1' }).expect(200)
  expect((await agent.get(`${S}/earnings`)).body.data).toMatchObject({ available: 0, paid: 90000, payouts: [{ reference: 'BANK-1' }] })
  expect(await Commission.countDocuments({ payout: null })).toBe(0)
})

test('marketplace statistics add up all shops', async () => {
  const [admin, a, b] = await Promise.all([ctx.admin(), ctx.shop('a@shop.test'), ctx.shop('b@shop.test')])
  const [p, q] = await Promise.all([a.add(), b.add({ sku: 'B' })])
  const buyer = await ctx.signUp({ email: 'c@shop.test' })
  await ctx.order([[p, 2], [q, 1]], { statuses: ['delivered', 'accepted'], at: new Date('2026-11-10'), customer: { _id: buyer.user.id, email: 'c@shop.test' } })
  await ctx.order([[q, 1]], { method: 'khalti', statuses: ['rejected'] })
  const { data } = (await admin.get(`${ADMIN}/stats`).expect(200)).body
  expect(data).toMatchObject({
    totals: { sales: 300000, commission: 20000, sellers: 2, products: 2, orders: 2 }, todo: { applications: 0, payouts: 0, refunds: 1, complaints: 0 },
    months: [{ month: '2026-11', sales: 300000, commission: 30000 }], shops: [{ sales: 200000 }, { sales: 100000 }], statuses: { delivered: 1, accepted: 1, rejected: 1 },
  })
  expect(data.methods).toEqual(expect.arrayContaining([{ method: 'cod', count: 1 }, { method: 'khalti', count: 1 }]))
  const users = (await admin.get(`${ADMIN}/users`)).body.data
  expect(users.find((u) => u.email === 'c@shop.test')).toMatchObject({ orders: 1, spent: 300000 })
  expect(await Order.countDocuments()).toBe(2)
})

test('the commission rate comes from the settings, unless a shop has its own', async () => {
  await Setting.deleteMany()
  const [admin, { agent, id }] = await Promise.all([ctx.admin(), ctx.shop()])
  const rate = async () => (await agent.get(`${S}/stats`)).body.data.commissionRate
  expect(await rate()).toBe(10)
  await Setting.create({ commissionRate: 12 })
  expect(await rate()).toBe(12)
  const set = (value) => admin.put(`${ADMIN}/sellers/${id}/commission`).send({ rate: value })
  await set(80).expect(422)
  await set(7.5).expect(200)
  expect(await rate()).toBe(7.5)
  await set(null).expect(200)
  expect(await rate()).toBe(12)
  await Setting.deleteMany()
})
