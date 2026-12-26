import request from 'supertest'
import { expect, test } from 'vitest'
import { createApp } from '../src/app.js'
import { ORIGIN } from './helpers.js'

test('health reports 503 when the database is not connected', async () => {
  const res = await request(createApp({ clientOrigins: [ORIGIN] })).get('/api/v1/health').expect(503)
  expect(res.body.data).toEqual({ status: 'unavailable', database: 'disconnected' })
})
