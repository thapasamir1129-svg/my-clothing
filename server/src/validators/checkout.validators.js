import { z } from 'zod'
import { PAYMENT_METHODS } from '../config/orders.js'
import { DISTRICTS } from '../config/districts.js'
import { itemBody } from './customer.validators.js'
import { numberParams } from './order.validators.js'

const text = (max) => z.string('This field is required.').trim().min(1, 'This field is required.').max(max, `Use ${max} characters or fewer.`)
const id = z.string().regex(/^[0-9a-f]{24}$/i, 'Not a valid ID.').toLowerCase()
const phone = z.string('This field is required.').trim().regex(/^9[678]\d{8}$/, 'Enter a valid 10-digit mobile number.')
const code = z.string().trim().toUpperCase().max(20, 'That coupon code is not valid.').default('')
const district = z.enum(DISTRICTS, 'Choose a district.')
const items = z.array(itemBody).min(1, 'Your bag is empty.').max(50)
  .refine((all) => new Set(all.map((i) => i.variant)).size === all.length, 'An item is listed twice.')
const paisa = z.number().int().min(0).max(100_000_000)

export const quoteBody = z.object({ items, code, district: district.default('Kathmandu') })
export const orderBody = z.object({
  key: z.uuid(), items, code, email: z.string('Enter a valid email address.').trim().toLowerCase().max(200).pipe(z.email('Enter a valid email address.')),
  address: z.object({ name: text(80), phone, line: text(200), city: text(80), district }),
  method: z.enum(PAYMENT_METHODS, 'This payment method is not available yet.'),
  qrShops: z.array(id).max(50).default([]), // only for QR: the shops the buyer was told they can pay this way
  expectedTotal: paisa, // only compared with the real total, so nobody pays a price they did not see
})
export const trackBody = z.object({ number: z.string().trim().toUpperCase().transform((s) => s.replace(/^(?!MC-)/, 'MC-')).pipe(numberParams.shape.number), phone })
export const myPartParams = numberParams.extend({ id })
export const returnBody = z.object({ type: z.enum(['return', 'exchange']), reason: text(500) })
export const settleReturnBody = z.object({ status: z.enum(['approved', 'rejected', 'completed']), note: z.string().trim().max(300).default(''), reference: z.string().trim().max(100).default('') })
  .refine((b) => b.status !== 'rejected' || b.note, { path: ['note'], message: 'Tell the customer why.' })

export const productIdParams = z.object({ id })
export const reviewBody = z.object({ rating: z.number().int().min(1).max(5), text: text(1000) })
export const questionBody = z.object({ text: text(500) })
export const replyBody = z.object({ text: text(1000) })
export const couponBody = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,12}$/, 'Use 4 to 12 letters or numbers.'), type: z.enum(['percent', 'flat']),
  value: z.number('Enter a value.').int('Use a whole number.').min(1, 'Enter a value above 0.').max(10_000_000, 'This number is too high.'), min: paisa.default(0),
  maxUses: z.number().int('Use a whole number.').min(1, 'Use 1 or more.').max(1_000_000).nullable().default(null), endsAt: z.iso.datetime({ offset: true }).nullable().default(null),
}).refine((c) => c.type !== 'percent' || c.value <= 90, { path: ['value'], message: 'Percent can be up to 90.' })
export const activeBody = z.object({ active: z.boolean() })
