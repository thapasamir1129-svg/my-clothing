import request from 'supertest'
import { expect, test, vi } from 'vitest'
import { AuditLog } from '../src/models/AuditLog.js'
import { Session } from '../src/models/Session.js'
import { User } from '../src/models/User.js'
import { A, cookieValue, sita, useAuthApp } from './auth-helpers.js'

const ctx = useAuthApp()

test('refresh swaps the token, and a stolen old token ends the session', async () => {
  const { res } = await ctx.signUp()
  const old = cookieValue(res, 'mc_refresh')
  const swapped = await request(ctx.app).post(`${A}/refresh`).set('Cookie', old).expect(200)
  const fresh = cookieValue(swapped, 'mc_refresh')
  expect(fresh).not.toBe(old)
  await request(ctx.app).post(`${A}/refresh`).set('Cookie', old).expect(200) // a second tab, moments later
  await Session.updateMany({}, { rotatedAt: new Date(Date.now() - 60_000) })
  await request(ctx.app).post(`${A}/refresh`).set('Cookie', old).expect(401)
  await request(ctx.app).post(`${A}/refresh`).set('Cookie', fresh).expect(401)
})

test('profile changes cannot change email or role', async () => {
  const { agent } = await ctx.signUp()
  const res = await agent.patch(`${A}/me`).send({ name: 'Sita S', phone: '9822222222', email: 'x@y.co', role: 'admin' }).expect(200)
  expect(res.body.data).toMatchObject({ name: 'Sita S', phone: '9822222222', email: sita.email, role: 'customer' })
})

test('changing the password signs out other browsers only', async () => {
  const { agent } = await ctx.signUp()
  const other = request.agent(ctx.app)
  await other.post(`${A}/login`).send(sita).expect(200)
  await agent.put(`${A}/password`).send({ current: 'wrong', password: 'new-password' }).expect(422)
  await agent.put(`${A}/password`).send({ current: sita.password, password: 'new-password' }).expect(200)
  expect((await agent.get(`${A}/me`)).body.data).not.toBeNull()
  await other.get(`${A}/me`).expect(401)
})

test('a reset link works once and signs out every browser', async () => {
  const { agent } = await ctx.signUp()
  await request(ctx.app).post(`${A}/forgot-password`).send({ email: 'who@shop.test' }).expect(200)
  await request(ctx.app).post(`${A}/forgot-password`).send({ email: sita.email }).expect(200)
  await vi.waitFor(() => expect(ctx.sendEmail).toHaveBeenCalledOnce(), 5000)
  const token = ctx.sendEmail.mock.calls[0][0].text.match(/reset-password#(\w+)/)[1]
  await vi.waitFor(async () => expect(await User.countDocuments({ resetTokenHash: token })).toBe(0)) // only its hash is stored
  await request(ctx.app).post(`${A}/reset-password`).send({ token, password: 'brand-new-one' }).expect(200)
  await request(ctx.app).post(`${A}/reset-password`).send({ token, password: 'another-one' }).expect(400)
  await agent.get(`${A}/me`).expect(401)
  await request(ctx.app).post(`${A}/login`).send({ email: sita.email, password: 'brand-new-one' }).expect(200)
})

test('an expired reset link is refused', async () => {
  await ctx.signUp()
  await request(ctx.app).post(`${A}/forgot-password`).send({ email: sita.email })
  await vi.waitFor(() => expect(ctx.sendEmail).toHaveBeenCalled(), 5000)
  await User.updateMany({}, { resetExpiresAt: new Date(Date.now() - 1000) })
  const token = ctx.sendEmail.mock.calls[0][0].text.match(/reset-password#(\w+)/)[1]
  await request(ctx.app).post(`${A}/reset-password`).send({ token, password: 'brand-new-one' }).expect(400)
})

test('only admins reach admin addresses', async () => {
  await request(ctx.app).get('/api/v1/admin/users').expect(401)
  for (const role of ['customer', 'seller']) {
    const { agent } = await ctx.signUp({ role, email: `${role}@shop.test` })
    await agent.get('/api/v1/admin/users').expect(403)
  }
})

test('suspending an account locks it out at once and is recorded', async () => {
  const admin = await ctx.signUp({ email: 'boss@shop.test' })
  await User.updateOne({ _id: admin.user.id }, { role: 'admin' })
  const { agent, user } = await ctx.signUp()
  const put = (id, status) => admin.agent.put(`/api/v1/admin/users/${id}/status`).send({ status })
  const list = await admin.agent.get('/api/v1/admin/users?role=customer').expect(200)
  expect(list.body).toMatchObject({ total: 1, page: 1, totalPages: 1, data: [{ email: sita.email }] })
  await put(user.id, 'suspended').expect(200)
  await agent.get(`${A}/me`).expect(401)
  await agent.post(`${A}/refresh`).expect(401)
  await request(ctx.app).post(`${A}/login`).send(sita).expect(403)
  await put(user.id, 'active').expect(200)
  await request(ctx.app).post(`${A}/login`).send(sita).expect(200)
  await put(admin.user.id, 'suspended').expect(404) // admins cannot be suspended here
  await put('not-an-id', 'active').expect(422)
  expect((await AuditLog.find().sort('_id')).map((a) => a.action)).toEqual(['user.suspended', 'user.active'])
})
