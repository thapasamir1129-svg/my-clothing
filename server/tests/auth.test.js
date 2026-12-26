import request from 'supertest'
import { expect, test } from 'vitest'
import { Session } from '../src/models/Session.js'
import { User } from '../src/models/User.js'
import { A, cookieValue, sita, useAuthApp } from './auth-helpers.js'

const ctx = useAuthApp()

test('registering signs you in, with a hashed password and private cookies', async () => {
  const { agent, res } = await ctx.signUp({ email: ' SITA@Shop.test ' })
  expect(res.body.data).toMatchObject({ email: 'sita@shop.test', role: 'customer' })
  expect(JSON.stringify(res.body)).not.toMatch(/hash|password/i)
  for (const c of res.headers['set-cookie']) expect(c).toMatch(/HttpOnly.*SameSite=Lax/)
  const saved = await User.findOne({ email: 'sita@shop.test' }).select('+passwordHash')
  expect(saved.passwordHash).toMatch(/^\$2[aby]\$12\$/)
  expect((await agent.get(`${A}/me`).expect(200)).body.data.name).toBe('Sita')
})

test('nobody can register as an admin or set hidden fields', async () => {
  await request(ctx.app).post(`${A}/register`).send({ ...sita, role: 'admin' }).expect(422)
  const { user } = await ctx.signUp({ status: 'suspended' })
  expect(user.status).toBe('active')
})

test('an email can only be used once, even at the same moment', async () => {
  const results = await Promise.all([1, 2].map(() => request(ctx.app).post(`${A}/register`).send(sita)))
  expect(results.map((r) => r.status).sort()).toEqual([201, 409])
  expect(results.find((r) => r.status === 409).body.error.fields.email).toMatch('already exists')
})

test('wrong password and unknown email look the same', async () => {
  await ctx.signUp()
  const wrong = await request(ctx.app).post(`${A}/login`).send({ email: sita.email, password: 'nope' }).expect(401)
  const unknown = await request(ctx.app).post(`${A}/login`).send({ email: 'who@shop.test', password: 'nope' }).expect(401)
  expect(wrong.body).toEqual(unknown.body)
  await request(ctx.app).post(`${A}/login`).send({ email: { $ne: '' }, password: 'x' }).expect(422)
  await request(ctx.app).post(`${A}/login`).send({ email: sita.email, password: sita.password }).expect(200)
})

test('password guessing is stopped after 10 tries on one account', async () => {
  await User.create({ ...sita, passwordHash: 'x' })
  const guess = () => request(ctx.app).post(`${A}/login`).send({ email: sita.email, password: 'guess' })
  const first = await Promise.all(Array.from({ length: 10 }, guess))
  expect(first.every((r) => r.status === 401)).toBe(true)
  await guess().expect(429)
})

test('guests get null, and logging out ends the session on the server', async () => {
  expect((await request(ctx.app).get(`${A}/me`).expect(200)).body.data).toBeNull()
  const { agent, res } = await ctx.signUp()
  const access = cookieValue(res, 'mc_access')
  await agent.post(`${A}/logout`).expect(200)
  expect(await Session.countDocuments()).toBe(0)
  expect((await request(ctx.app).get(`${A}/me`).set('Cookie', access)).body.data).toBeNull() // a copied cookie is useless too
})

test('the login page choice must match the saved account, and never changes it', async () => {
  await ctx.signUp()
  await ctx.signUp({ email: 'shop@shop.test', role: 'seller' })
  await User.create({ ...sita, email: 'boss@shop.test', role: 'admin', passwordHash: (await User.findOne({ email: sita.email }).select('+passwordHash')).passwordHash })
  await Session.deleteMany()
  const login = (email, role, password = sita.password) => request(ctx.app).post(`${A}/login`).send({ email, password, role })

  const wrong = await login(sita.email, 'seller').expect(403)
  expect(wrong.body.error).toMatchObject({ code: 'WRONG_ACCOUNT_TYPE', fields: { email: expect.stringContaining('customer account') } })
  expect(wrong.headers['set-cookie']).toBeUndefined()
  expect((await login('shop@shop.test', 'customer').expect(403)).body.error.message).toContain('seller account')
  expect(await Session.countDocuments()).toBe(0)
  // Without the password, the kind of account stays secret.
  expect((await login(sita.email, 'seller', 'nope').expect(401)).body).toEqual((await login('who@shop.test', 'seller', 'nope').expect(401)).body)

  expect((await login(sita.email, 'customer').expect(200)).body.data.role).toBe('customer')
  expect((await login('shop@shop.test', 'seller').expect(200)).body.data.role).toBe('seller')
  for (const role of ['customer', 'seller']) expect((await login('boss@shop.test', role).expect(200)).body.data.role).toBe('admin')
  await login(sita.email, 'admin').expect(422)
})

test('each kind of account is kept out of the other areas by the server', async () => {
  const customer = (await ctx.signUp()).agent
  const seller = (await ctx.signUp({ email: 'shop@shop.test', role: 'seller' })).agent
  await customer.get('/api/v1/seller/shop').expect(403)
  await seller.get('/api/v1/seller/shop').expect(200)
  await seller.get('/api/v1/cart').expect(403)
  await customer.get('/api/v1/cart').expect(200)
  for (const agent of [customer, seller]) await agent.get('/api/v1/admin/sellers').expect(403)
})
