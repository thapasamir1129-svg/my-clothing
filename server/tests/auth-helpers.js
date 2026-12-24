import request from 'supertest'
import { beforeEach, expect, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { AuditLog } from '../src/models/AuditLog.js'
import { Session } from '../src/models/Session.js'
import { User } from '../src/models/User.js'
import { ORIGIN, useTestDb } from './helpers.js'

export const A = '/api/v1/auth'
export const sita = { name: 'Sita', email: 'sita@shop.test', phone: '9811111111', password: 'correct-horse' }
export const cookieValue = (res, name) => res.headers['set-cookie'].find((c) => c.startsWith(`${name}=`)).split(';')[0]

// A fresh app and empty collections for every test. Read ctx.app and ctx.sendEmail inside tests.
export function useAuthApp() {
  const ctx = {}
  useTestDb()
  beforeEach(async () => {
    await Promise.all([User.init(), Session.init()])
    await Promise.all([User.deleteMany(), Session.deleteMany(), AuditLog.deleteMany()])
    ctx.sendEmail = vi.fn(async () => {})
    ctx.app = createApp({ clientOrigins: [ORIGIN], config: { jwtSecret: 'x'.repeat(32), secureCookies: false, clientUrl: ORIGIN, sendEmail: ctx.sendEmail } })
  })
  ctx.signUp = async (details = {}) => {
    const agent = request.agent(ctx.app)
    const res = await agent.post(`${A}/register`).send({ ...sita, ...details }).expect(201)
    return { agent, user: res.body.data, res }
  }
  return ctx
}
