import { expect, test } from 'vitest'
import { Commission } from '../src/models/Commission.js'
import { Payout } from '../src/models/Payout.js'
import { Seller } from '../src/models/Seller.js'
import { S, useOrderApp } from './catalog-helpers.js'

const ctx = useOrderApp()
const ago = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000)
const done = (days) => ({ statuses: ['delivered'], at: ago(days) })

test('earnings unlock a week after delivery and are paid out once', async () => {
  const [{ agent, id, add }, other] = await Promise.all([ctx.shop(), ctx.shop('other@shop.test')])
  const [p, q] = [await add(), await other.add({ sku: 'B' })]
  await ctx.order([[p, 1]], done(30))
  await ctx.order([[p, 2]], done(20))
  await ctx.order([[p, 1]], done(3)) // still inside the return window
  await ctx.order([[q, 1]], done(30))
  const get = async () => (await agent.get(`${S}/earnings`).expect(200)).body.data
  expect(await get()).toMatchObject({ earned: 360000, available: 270000, waiting: 90000, paid: 0, payouts: [] })

  const both = await Promise.all([agent.post(`${S}/payouts`), agent.post(`${S}/payouts`)]) // a double click
  expect(both.map((r) => r.status).sort()).toEqual([201, 409])
  expect(await get()).toMatchObject({ available: 0, waiting: 90000, payouts: [{ amount: 270000, orders: 2, status: 'requested' }] })
  expect(await Payout.countDocuments()).toBe(1)
  expect(await Commission.countDocuments({ seller: id, payout: null })).toBe(1)
  expect((await other.agent.get(`${S}/earnings`)).body.data.available).toBe(90000)
})

test('a payout needs somewhere to send it', async () => {
  const { agent, id, add } = await ctx.shop()
  await ctx.order([[await add(), 1]], done(30))
  await Seller.updateOne({ _id: id }, { $unset: { bank: 1 } })
  expect((await agent.post(`${S}/payouts`).expect(409)).body.error.code).toBe('NO_BANK')
})

test('statistics count sales by month, category and product, but not pending or rejected orders', async () => {
  const { agent, add } = await ctx.shop()
  const [tee, cap] = [await add(), await add({ sku: 'B', name: 'Cap', price: 50000 })]
  await ctx.order([[tee, 1], [cap, 3]], { statuses: ['delivered'], at: new Date('2026-10-31T19:00:00Z') }) // already 1 November in Nepal
  await ctx.order([[tee, 1]], { statuses: ['shipped'], at: new Date('2026-12-05') })
  await ctx.order([[tee, 1]])
  await ctx.order([[tee, 1]], { statuses: ['rejected'] })
  const { data } = (await agent.get(`${S}/stats`).expect(200)).body
  expect(data).toMatchObject({
    statuses: { delivered: 1, shipped: 1, pending: 1, rejected: 1 }, delivered: { sales: 250000, net: 225000 }, commissionRate: 10,
    months: [{ month: '2026-11', orders: 1, sales: 250000, commission: 25000, net: 225000 }, { month: '2026-12', orders: 1, sales: 100000 }],
    categories: [{ name: 'Men', sales: 350000 }], top: [{ name: 'Cap', units: 3 }, { name: 'Plain tee', units: 2 }],
  })
})
