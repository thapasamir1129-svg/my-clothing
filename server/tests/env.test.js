import { expect, test } from 'vitest'
import { loadEnv } from '../src/config/env.js'

const JWT_SECRET = 'x'.repeat(32)

test('fills in defaults and splits origins', () => {
  expect(loadEnv({ JWT_SECRET, MONGODB_URI: 'mongodb://localhost/x', CLIENT_ORIGINS: 'https://a.com/, https://b.com' }))
    .toMatchObject({ PORT: 5000, NODE_ENV: 'development', TRUST_PROXY: 0, DNS_SERVERS: [], CLIENT_ORIGINS: ['https://a.com', 'https://b.com'] })
})

test('explains a missing database address', () => {
  expect(() => loadEnv({ MONGODB_URI: '' })).toThrow('MONGODB_URI: is missing')
})

test('does not reveal a badly typed secret', () => {
  let message = ''
  try { loadEnv({ MONGODB_URI: 'user:hunter2@cluster' }) } catch (e) { message = e.message }
  expect(message).toContain('must start with mongodb://')
  expect(message).not.toContain('hunter2')
})

test('production needs an email account', () => {
  const env = { JWT_SECRET, MONGODB_URI: 'mongodb://localhost/x', NODE_ENV: 'production' }
  expect(() => loadEnv(env)).toThrow('SMTP_URL')
  expect(loadEnv({ ...env, SMTP_URL: 'smtp://mail.test' }).NODE_ENV).toBe('production')
})
