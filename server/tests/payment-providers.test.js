import { afterEach, expect, test, vi } from 'vitest'
import { loadEnv } from '../src/config/env.js'
import { createEsewa, createKhalti, createProviders, signEsewa, toPaisa, toRupees } from '../src/services/payment-providers.js'

// No database and no internet: fetch is replaced.
const answer = (body, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })))
afterEach(() => vi.unstubAllGlobals())
const SECRET = '8gBm/:&EnhH.1/q' // eSewa's public test secret
const order = { key: 'try-1', amount: 110050, number: 'MC-1', returnUrl: 'http://shop.test/payment/try-1', siteUrl: 'http://shop.test', customer: { name: 'Gita' } }

test('amounts change between paisa and rupees without rounding errors', () => {
  expect([110000, 110050, 1005].map(toRupees)).toEqual(['1100', '1100.50', '10.05'])
  expect(['1,000.0', 100, '10.05', '1100.50'].map(toPaisa)).toEqual([100000, 10000, 1005, 110050])
})

test('eSewa: the signature matches the example eSewa publishes, and the form is complete', async () => {
  const names = ['transaction_code', 'status', 'total_amount', 'transaction_uuid', 'product_code', 'signed_field_names']
  const example = { transaction_code: '000AWEO', status: 'COMPLETE', total_amount: '1000.0', transaction_uuid: '250610-162413', product_code: 'EPAYTEST', signed_field_names: names.join() }
  expect(signEsewa(SECRET, example, names)).toBe('62GcfZTmVkzhtUeh+QJ1AqiJrjoWWGof3U+eTPTZ7fA=')
  const { url, fields } = await createEsewa({ productCode: 'EPAYTEST', secret: SECRET }).start(order)
  expect(url).toBe('https://rc-epay.esewa.com.np/api/epay/main/v2/form')
  expect(fields).toMatchObject({ amount: '1100.50', total_amount: '1100.50', transaction_uuid: 'try-1', signed_field_names: 'total_amount,transaction_uuid,product_code', success_url: order.returnUrl })
  expect(JSON.stringify(fields)).not.toContain(SECRET)
})

test('eSewa: only COMPLETE is paid, and unknown answers wait', async () => {
  const esewa = createEsewa({ productCode: 'EPAYTEST', secret: SECRET })
  for (const [status, result] of [['COMPLETE', 'paid'], ['NOT_FOUND', 'open'], ['PENDING', 'pending'], ['AMBIGUOUS', 'pending'], ['CANCELED', 'failed'], ['SOMETHING_NEW', 'pending']]) {
    answer({ status, total_amount: 1100.5, ref_id: '0ABC' })
    expect(await esewa.check(order)).toEqual({ result, received: 110050, transactionId: '0ABC' })
  }
  expect(fetch.mock.calls[0][0]).toContain('total_amount=1100.50&transaction_uuid=try-1')
  answer({ code: 0, error_message: 'Service is currently unavailable' })
  await expect(esewa.check(order)).rejects.toMatchObject({ status: 502 })
})

test('Khalti: starts a payment, and reads the answer even with status 400', async () => {
  const khalti = createKhalti({ secretKey: 'k' })
  answer({ pidx: 'P1', payment_url: 'https://test-pay.khalti.com/?pidx=P1' })
  expect(await khalti.start(order)).toEqual({ providerId: 'P1', url: 'https://test-pay.khalti.com/?pidx=P1' })
  const [url, sent] = fetch.mock.calls[0]
  expect([url, sent.headers.Authorization, JSON.parse(sent.body).amount]).toEqual(['https://dev.khalti.com/api/v2/epayment/initiate/', 'Key k', 110050])
  for (const [status, result, code] of [['Completed', 'paid', 200], ['Initiated', 'open', 200], ['Pending', 'pending', 200], ['Expired', 'failed', 400], ['User canceled', 'failed', 400]]) {
    answer({ status, total_amount: 110050, transaction_id: null }, code)
    expect(await khalti.check({ providerId: 'P1' })).toEqual({ result, received: 110050, transactionId: null })
  }
})

test('Khalti: a refusal or a broken answer is a clear error', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const khalti = createKhalti({ secretKey: 'secret-key' })
  for (const [body, status] of [[{ detail: 'Invalid token.', status_code: 401 }, 401], ['<html>', 502]]) {
    answer(body, status)
    await expect(khalti.start(order)).rejects.toMatchObject({ code: 'PAYMENT_DOWN' })
    await expect(khalti.check({ providerId: 'P1' })).rejects.toMatchObject({ code: 'PAYMENT_DOWN' })
  }
  expect(JSON.stringify(console.error.mock.calls)).not.toContain('secret-key')
})

test('methods without keys are off, and test codes cannot take real money', () => {
  const base = { MONGODB_URI: 'mongodb://x/y', JWT_SECRET: 'x'.repeat(32) }
  expect(createProviders(loadEnv(base))).toEqual({})
  expect(Object.keys(createProviders(loadEnv({ ...base, ESEWA_PRODUCT_CODE: 'EPAYTEST', ESEWA_SECRET: SECRET, KHALTI_ENABLED: 'true', KHALTI_SECRET_KEY: 'k' })))).toEqual(['esewa', 'khalti'])
  expect(() => loadEnv({ ...base, ESEWA_SECRET: SECRET })).toThrow('ESEWA_PRODUCT_CODE')
  expect(() => loadEnv({ ...base, ESEWA_PRODUCT_CODE: 'EPAYTEST', ESEWA_SECRET: SECRET, PAYMENTS_LIVE: 'true' })).toThrow('public test code')
})
