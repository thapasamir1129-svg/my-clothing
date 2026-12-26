import { expect, test } from 'vitest'
import { createAdmin } from '../scripts/create-admin.js'
import { User } from '../src/models/User.js'
import { A, sita, useAuthApp } from './auth-helpers.js'
import request from 'supertest'

const ctx = useAuthApp()
const details = { ADMIN_EMAIL: 'Owner@Shop.test', ADMIN_NAME: 'Owner', ADMIN_PHONE: '9811111111', ADMIN_PASSWORD: 'a-long-password' }

test('creates an admin who can log in', async () => {
  await createAdmin(details)
  const { body } = await request(ctx.app).post(`${A}/login`).send({ email: 'owner@shop.test', password: details.ADMIN_PASSWORD }).expect(200)
  expect(body.data.role).toBe('admin')
})

test('says what is wrong without showing the password', async () => {
  const error = await createAdmin({ ...details, ADMIN_PHONE: undefined, ADMIN_PASSWORD: 'short' }).catch((e) => e)
  expect(error.message).toContain('ADMIN_PHONE: is missing')
  expect(error.message).toContain('at least 12 characters')
  expect(error.message).not.toContain('short\n')
  expect(await User.countDocuments()).toBe(0)
})

test('never changes an account that already exists', async () => {
  await ctx.signUp({ email: 'owner@shop.test' })
  await expect(createAdmin(details)).rejects.toThrow('already exists')
  expect((await User.findOne({ email: 'owner@shop.test' })).role).toBe('customer')
  await request(ctx.app).post(`${A}/login`).send({ email: 'owner@shop.test', password: sita.password }).expect(200)
})
