import request from 'supertest'
import { expect, test } from 'vitest'
import { AuditLog } from '../src/models/AuditLog.js'
import { ADMIN, application, S, useCatalogApp } from './catalog-helpers.js'

const ctx = useCatalogApp()

test('a shop is applied for, rejected with a reason, sent again and approved', async () => {
  const admin = await ctx.admin()
  const { agent } = await ctx.signUp({ role: 'seller' })
  expect((await agent.get(`${S}/shop`).expect(200)).body.data).toBeNull()
  const made = await agent.post(`${S}/apply`).send({ ...application, status: 'approved' }).expect(201)
  expect(made.body.data).toMatchObject({ status: 'pending', bank: { accountLast4: '7890' } })
  expect(JSON.stringify(made.body)).not.toContain('1234567890')
  await agent.post(`${S}/apply`).send(application).expect(409)
  await agent.post(`${S}/products`).send(ctx.tee).expect(403) // not approved yet

  const put = (body) => admin.put(`${ADMIN}/sellers/${made.body.data.id}/status`).send(body)
  await put({ status: 'rejected' }).expect(422) // a reason is needed
  await put({ status: 'rejected', note: 'Wrong PAN' }).expect(200)
  expect((await agent.get(`${S}/shop`)).body.data).toMatchObject({ status: 'rejected', note: 'Wrong PAN' })
  await agent.post(`${S}/resubmit`).send({ ...application, pan: '987654321' }).expect(200)
  await agent.post(`${S}/resubmit`).send(application).expect(409)
  const list = await admin.get(`${ADMIN}/sellers`).expect(200)
  expect(list.body.data[0]).toMatchObject({ pan: '987654321', status: 'pending', owner: { email: 'sita@shop.test' } })
  await put({ status: 'approved' }).expect(200)
  await agent.post(`${S}/products`).send(ctx.tee).expect(201)
  expect(await AuditLog.countDocuments()).toBe(2)
})

test('customers and guests cannot use seller addresses', async () => {
  const { agent } = await ctx.signUp()
  await agent.post(`${S}/apply`).send(application).expect(403)
  await request(ctx.app).get(`${S}/products`).expect(401)
})

test('payout details keep the saved account number when it is left blank', async () => {
  const { agent } = await ctx.shop()
  const res = await agent.patch(`${S}/shop`).send({ bank: { bankName: 'New Bank', holder: 'S' }, status: 'pending', pan: '000000000' }).expect(200)
  expect(res.body.data).toMatchObject({ status: 'approved', pan: '123456789', bank: { bankName: 'New Bank', accountLast4: '7890' } })
})

test('categories: admins only, no repeats, and not removed while in use', async () => {
  const admin = await ctx.admin()
  const { agent, add } = await ctx.shop()
  await agent.post(`${ADMIN}/categories`).send({ name: 'X' }).expect(403)
  await admin.post(`${ADMIN}/categories`).send({ name: 'MEN' }).expect(409)
  const bags = (await admin.post(`${ADMIN}/categories`).send({ name: 'Bags' }).expect(201)).body.data
  await admin.post(`${ADMIN}/categories`).send({ name: 'Tees', parent: bags.id }).expect(201) // same name, other parent
  const tree = (await request(ctx.app).get('/api/v1/categories').expect(200)).body.data
  expect(tree.map((c) => [c.name, c.subs.map((s) => s.name)])).toEqual([['Men', ['Tees']], ['Bags', ['Tees']]])
  await add()
  await admin.delete(`${ADMIN}/categories/${ctx.men.id}`).expect(409)
  await admin.delete(`${ADMIN}/categories/${ctx.tees.id}`).expect(409)
  await admin.delete(`${ADMIN}/categories/${bags.id}`).expect(200)
  expect((await request(ctx.app).get('/api/v1/categories')).body.data).toHaveLength(1)
})
