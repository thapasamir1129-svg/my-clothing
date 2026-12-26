import { expect, test } from 'vitest'
import { loadEnv } from '../src/config/env.js'
import { createProviders } from '../src/services/payment-providers.js'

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

test('reads the Cloudinary address, or refuses a wrong one without showing it', () => {
  const env = { JWT_SECRET, MONGODB_URI: 'mongodb://localhost/x' }
  expect(loadEnv(env).CLOUDINARY_URL).toBeNull()
  expect(loadEnv({ ...env, CLOUDINARY_URL: 'cloudinary://12:shh@shop' }).CLOUDINARY_URL).toEqual({ apiKey: '12', apiSecret: 'shh', cloudName: 'shop' })
  expect(() => loadEnv({ ...env, CLOUDINARY_URL: 'shh-secret' })).toThrow(/^(?![^]*shh-secret)[^]*CLOUDINARY_URL/)
})

test('paying by QR is off until it is switched on', () => {
  const env = { JWT_SECRET, MONGODB_URI: 'mongodb://localhost/x' }
  expect(loadEnv(env).QR_ENABLED).toBe(false)
  expect(loadEnv({ ...env, QR_ENABLED: 'true' }).QR_ENABLED).toBe(true)
})

test('a Khalti key alone does not switch Khalti on', () => {
  const env = { JWT_SECRET, MONGODB_URI: 'mongodb://localhost/x', KHALTI_SECRET_KEY: 'key' }
  expect(Object.keys(createProviders(loadEnv(env)))).toEqual([])
  expect(Object.keys(createProviders(loadEnv({ ...env, KHALTI_ENABLED: 'true' })))).toEqual(['khalti'])
  expect(() => loadEnv({ ...env, KHALTI_ENABLED: 'yes' })).toThrow('KHALTI_ENABLED')
})
