import { createHmac } from 'node:crypto'
import { ApiError } from '../utils/ApiError.js'

// Each provider has the same two functions:
//   start({ key, amount, number, returnUrl, siteUrl, customer }) -> { providerId, url, fields }. With fields, the browser posts them to url as a form.
//   check({ key, providerId, amount }) -> { result, received, transactionId }
// result: 'paid', 'failed', 'open' (nothing paid yet) or 'pending' (money may be on its way, so wait).
// Amounts are paisa here. eSewa works in rupees and Khalti in paisa.

const ESEWA = {
  test: { form: 'https://rc-epay.esewa.com.np/api/epay/main/v2/form', status: 'https://rc.esewa.com.np/api/epay/transaction/status/' },
  live: { form: 'https://epay.esewa.com.np/api/epay/main/v2/form', status: 'https://epay.esewa.com.np/api/epay/transaction/status/' },
}
const KHALTI = { test: 'https://dev.khalti.com/api/v2', live: 'https://khalti.com/api/v2' }
const ESEWA_RESULTS = { COMPLETE: 'paid', NOT_FOUND: 'open', CANCELED: 'failed', FULL_REFUND: 'failed' }
const KHALTI_RESULTS = { Completed: 'paid', Initiated: 'open', Expired: 'failed', 'User canceled': 'failed', Refunded: 'failed' }

const down = (name) => new ApiError(502, 'PAYMENT_DOWN', `${name} is not answering right now. Please try again in a few minutes.`)

async function ask(name, url, options) {
  try {
    const res = await fetch(url, { ...options, signal: AbortSignal.timeout(10_000) })
    return { ok: res.ok, status: res.status, body: await res.json() }
  } catch (error) {
    console.error(`${name} did not answer:`, error.cause?.code || error.name)
    throw down(name)
  }
}

export const toRupees = (paisa) => (paisa % 100 ? (paisa / 100).toFixed(2) : String(paisa / 100))
export const toPaisa = (rupees) => Math.round(Number(String(rupees).replaceAll(',', '')) * 100) // eSewa can write 1,000.0
export const signEsewa = (secret, fields, names) => createHmac('sha256', secret).update(names.map((n) => `${n}=${fields[n]}`).join(',')).digest('base64')

export function createEsewa({ productCode, secret, live = false, urls = {} }) {
  const at = { ...ESEWA[live ? 'live' : 'test'], ...urls }
  return {
    async start({ key, amount, returnUrl }) {
      const total = toRupees(amount), names = ['total_amount', 'transaction_uuid', 'product_code']
      const fields = {
        amount: total, tax_amount: '0', product_service_charge: '0', product_delivery_charge: '0', total_amount: total,
        transaction_uuid: key, product_code: productCode, success_url: returnUrl, failure_url: returnUrl, signed_field_names: names.join(),
      }
      return { providerId: '', url: at.form, fields: { ...fields, signature: signEsewa(secret, fields, names) } }
    },
    async check({ key, amount }) {
      const { body } = await ask('eSewa', `${at.status}?${new URLSearchParams({ product_code: productCode, total_amount: toRupees(amount), transaction_uuid: key })}`)
      if (typeof body?.status !== 'string') throw down('eSewa')
      return { result: ESEWA_RESULTS[body.status] || 'pending', received: toPaisa(body.total_amount), transactionId: body.ref_id || null }
    },
  }
}

export function createKhalti({ secretKey, live = false, url = KHALTI[live ? 'live' : 'test'] }) {
  const post = (path, body) => ask('Khalti', `${url}${path}`, { method: 'POST', headers: { Authorization: `Key ${secretKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  return {
    async start({ key, amount, number, returnUrl, siteUrl, customer }) {
      const { ok, status, body } = await post('/epayment/initiate/', { return_url: returnUrl, website_url: siteUrl, amount, purchase_order_id: key, purchase_order_name: `Order ${number}`, customer_info: customer })
      if (!ok || !body?.pidx || !body.payment_url) {
        console.error('Khalti refused to start a payment:', status, body?.error_key || body?.detail || '')
        throw down('Khalti')
      }
      return { providerId: body.pidx, url: body.payment_url }
    },
    async check({ providerId }) {
      // Expired and cancelled payments are answered with status 400, so the text decides and not the code.
      const { body } = await post('/epayment/lookup/', { pidx: providerId })
      if (typeof body?.status !== 'string') throw down('Khalti')
      return { result: KHALTI_RESULTS[body.status] || 'pending', received: body.total_amount, transactionId: body.transaction_id || null }
    },
  }
}

// The providers that have keys in the settings. The others are not offered at the checkout. Khalti also needs KHALTI_ENABLED=true.
export const createProviders = (env) => ({
  ...(env.ESEWA_SECRET && { esewa: createEsewa({ productCode: env.ESEWA_PRODUCT_CODE, secret: env.ESEWA_SECRET, live: env.PAYMENTS_LIVE, urls: env.ESEWA_STATUS_URL ? { status: env.ESEWA_STATUS_URL } : {} }) }),
  ...(env.KHALTI_ENABLED && env.KHALTI_SECRET_KEY && { khalti: createKhalti({ secretKey: env.KHALTI_SECRET_KEY, live: env.PAYMENTS_LIVE }) }),
})
