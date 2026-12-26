import { Router } from 'express'
import request from 'supertest'
import { afterEach, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { createApp } from '../src/app.js'
import { validate } from '../src/middleware/validate.js'
import { ORIGIN } from './helpers.js'

const routes = Router()
routes.get('/ok', (req, res) => res.json({ data: 'ok' }))
routes.post('/echo', validate({ body: z.object({ name: z.string('Enter a name.').min(1, 'Enter a name.') }) }), (req, res) => res.json({ data: req.valid.body }))
routes.get('/crash', async () => { throw new Error('secret database detail') })
const make = (options) => createApp({ clientOrigins: [ORIGIN], routes, ...options })
const app = make()

afterEach(() => { vi.restoreAllMocks() })

test('unknown addresses return the standard error', async () => {
  const res = await request(app).get('/api/v1/nope').expect(404)
  expect(res.body.error).toEqual({ code: 'NOT_FOUND', message: 'That address does not exist.', fields: {} })
})

test('validation names the field and removes unknown fields', async () => {
  const bad = await request(app).post('/api/v1/echo').send({}).expect(422)
  expect(bad.body.error.fields).toEqual({ name: 'Enter a name.' })
  const good = await request(app).post('/api/v1/echo').send({ name: 'Sita', role: 'admin' }).expect(200)
  expect(good.body.data).toEqual({ name: 'Sita' })
})

test('broken JSON is a 400, not a crash', async () => {
  const res = await request(app).post('/api/v1/echo').type('json').send('{oops').expect(400)
  expect(res.body.error.code).toBe('BAD_JSON')
})

test('unexpected errors are logged but not shown', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const res = await request(app).get('/api/v1/crash').expect(500)
  expect(res.text).not.toContain('secret')
  expect(log).toHaveBeenCalledOnce()
})

test('other websites cannot change data or read replies', async () => {
  const evil = await request(app).post('/api/v1/echo').set('Origin', 'https://evil.test').send({ name: 'x' }).expect(403)
  expect(evil.body.error.code).toBe('BAD_ORIGIN')
  expect(evil.headers['access-control-allow-origin']).toBeUndefined()
  const ours = await request(app).post('/api/v1/echo').set('Origin', ORIGIN).send({ name: 'x' }).expect(200)
  expect(ours.headers['access-control-allow-origin']).toBe(ORIGIN)
})

test('too many requests are refused', async () => {
  const strict = make({ requestsPerMinute: 2 })
  await request(strict).get('/api/v1/ok').expect(200)
  await request(strict).get('/api/v1/ok').expect(200)
  const res = await request(strict).get('/api/v1/ok').expect(429)
  expect(res.body.error.code).toBe('TOO_MANY_REQUESTS')
})
