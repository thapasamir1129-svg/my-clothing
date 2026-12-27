import request from 'supertest'
import { beforeEach, expect, test } from 'vitest'
import { createAdminRoutes } from '../src/routes/admin.routes.js'
import { createSellerRoutes } from '../src/routes/seller.routes.js'
import { HIDDEN, hidePersonal } from '../src/middleware/demo.js'
import { Complaint } from '../src/models/Complaint.js'
import { Product } from '../src/models/Product.js'
import { Seller } from '../src/models/Seller.js'
import { Setting } from '../src/models/Setting.js'
import { User } from '../src/models/User.js'
import { A } from './auth-helpers.js'
import { ADMIN, S, useCatalogApp } from './catalog-helpers.js'

const ctx = useCatalogApp()
beforeEach(() => { ctx.app.get('config').demoLimits = true })
const account = async (email, role) => {
  const made = await ctx.signUp({ email })
  await User.updateOne({ _id: made.user.id }, { role })
  return made.agent
}
const demoAdmin = () => account('admin@myclothing.test', 'admin')

test('the demo admin cannot use any address that changes something', async () => {
  const agent = await demoAdmin()
  const changes = createAdminRoutes().stack.filter((l) => l.route).flatMap(({ route }) => Object.keys(route.methods).map((m) => [m, route.path])).filter(([m]) => m !== 'get')
  expect(changes.length).toBeGreaterThan(15)
  for (const [method, path] of changes) {
    const res = await agent[method](ADMIN + path.replace(/:\w+/g, '64b000000000000000000000'))
    expect([path, res.status, res.body.error.code]).toEqual([path, 403, 'DEMO_READ_ONLY'])
  }
  await agent.put(`${ADMIN}/settings`).send({ announcement: 'Hacked' }).expect(403)
  expect(await Setting.countDocuments({ announcement: 'Hacked' })).toBe(0)
})

test("the demo admin does not see visitors' details, and a real admin does", async () => {
  await ctx.signUp({ email: 'visitor@real.test', name: 'Real Person', phone: '9812345678' })
  await account('customer@myclothing.test', 'customer')
  await Complaint.create({ role: 'visitor', from: 'Real Person', email: 'visitor@real.test', subject: 'Help', text: 'Call me on 9812345678' })
  const demo = await demoAdmin()
  const pages = async (agent) => (await Promise.all(['users?role=customer', 'complaints'].map((p) => agent.get(`${ADMIN}/${p}`).expect(200)))).map((r) => r.text).join()
  const seen = await pages(demo)
  expect(seen).not.toMatch(/Real Person|visitor@real|9812345678/)
  expect(seen).toContain(HIDDEN)
  expect(seen).toContain('customer@myclothing.test')
  expect(await pages(await account('owner@real.test', 'admin'))).toMatch(/Real Person.*9812345678/s)
})

test('hides addresses, bank details and PAN, but keeps names of products and shops', () => {
  const order = { number: 'MC-1', email: 'a@real.test', address: { name: 'Ram', phone: '98', line: 'Ward 1', city: 'Kathmandu' }, parts: [{ shop: 'Thread House', items: [{ name: 'Tee' }] }] }
  expect(hidePersonal(order)).toEqual({ number: 'MC-1', email: HIDDEN, address: { name: HIDDEN, phone: HIDDEN, line: HIDDEN, city: 'Kathmandu' }, parts: [{ shop: 'Thread House', items: [{ name: 'Tee' }] }] })
  const shop = { shopName: 'Real shop', pan: '123456789', bank: { bankName: 'Bank', holder: 'Ram', accountLast4: '1234' }, owner: { name: 'Ram', email: 'a@real.test' } }
  expect(hidePersonal(shop)).toMatchObject({ shopName: 'Real shop', pan: HIDDEN, bank: { holder: HIDDEN, accountLast4: HIDDEN }, owner: { name: HIDDEN, email: HIDDEN } })
})

test('order search by the demo admin only looks at order numbers', async () => {
  const { listOrders } = await import('../src/services/admin-order.service.js')
  const { Order } = await import('../src/models/Order.js')
  await Order.deleteMany()
  await Order.create({ number: 'MC-77', email: 'a@real.test', address: { name: 'Ram', phone: '9812345678' }, subtotal: 1, discount: 0, deliveryFee: 0, total: 1, payment: { method: 'cod' } })
  const demo = await demoAdmin()
  const total = async (q) => (await demo.get(`${ADMIN}/orders`).query({ q }).expect(200)).body.total
  expect([await total('98123'), await total('Ram'), await total('MC-77')]).toEqual([0, 0, 1])
  expect((await listOrders({ q: '98123', page: 1, limit: 5 })).total).toBe(1)
})

test('nobody can take over a demo account', async () => {
  const agent = await account('customer@myclothing.test', 'customer')
  await agent.patch(`${A}/me`).send({ name: 'Mine now', phone: '9811111111' }).expect(403)
  await agent.put(`${A}/password`).send({ current: 'correct-horse', password: 'mine-now-123' }).expect(403)
  expect((await agent.get(`${A}/me`)).body.data.demo).toBe(true)
  const normal = await ctx.signUp({ email: 'me@real.test' })
  await normal.agent.patch(`${A}/me`).send({ name: 'New name', phone: '9811111111' }).expect(200)
  expect((await normal.agent.get(`${A}/me`)).body.data.demo).toBeUndefined()
})

test('the demo seller can look at its shop but change nothing, and other sellers work as before', async () => {
  const limits = (on) => { ctx.app.get('config').demoLimits = on }
  limits(false)
  const [demo, real] = [await ctx.shop('seller@myclothing.test'), await ctx.shop('real@shop.test')]
  const [mine, theirs] = [await demo.add(), await real.add({ sku: 'REAL' })]
  limits(true)
  const changes = createSellerRoutes().stack.filter((l) => l.route).flatMap(({ route }) => Object.keys(route.methods).map((m) => [m, S + route.path])).filter(([m]) => m !== 'get')
  expect(changes.length).toBeGreaterThan(12)
  for (const [method, path] of [...changes, ['post', '/api/v1/complaints'], ['put', '/api/v1/notifications/read']]) {
    const res = await demo.agent[method](path.replace(/:\w+/g, mine.id))
    expect([path, res.status, res.body.error?.code]).toEqual([path, 403, 'DEMO_READ_ONLY'])
  }
  await demo.agent.patch(`${S}/shop`).send({ shopName: 'Hacked' }).expect(403)
  await demo.agent.delete(`${S}/products/${mine.id}`).expect(403)
  expect([await Seller.countDocuments({ shopName: 'Hacked' }), await Product.countDocuments({ _id: mine.id })]).toEqual([0, 1])
  for (const path of ['shop', 'products', 'orders', 'stats', 'earnings', 'coupons', 'reviews']) await demo.agent.get(`${S}/${path}`).expect(200)

  await real.agent.patch(`${S}/shop`).send({ shopName: 'New name' }).expect(200)
  await real.agent.put('/api/v1/notifications/read').expect(200)
  await real.agent.delete(`${S}/products/${theirs.id}`).expect(200)
})

test('on your own computer the demo admin is not limited', async () => {
  ctx.app.get('config').demoLimits = false
  const agent = await demoAdmin()
  await agent.post(`${ADMIN}/categories`).send({ name: 'Hats' }).expect(201)
  await request(ctx.app).get(`${S}/orders`).expect(401)
})
