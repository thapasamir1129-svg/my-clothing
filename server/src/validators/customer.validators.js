import { z } from 'zod'

const id = z.string().regex(/^[0-9a-f]{24}$/i, 'Not a valid ID.').toLowerCase()
const qty = (min) => z.number().int('Use a whole number.').min(min).max(1000, 'That is too many.')
const text = (max) => z.string('This field is required.').trim().min(1, 'This field is required.').max(max, `Use ${max} characters or fewer.`)

const item = z.object({ product: id, variant: id, qty: qty(1) })
export const itemBody = item
export const mergeBody = z.object({ items: z.array(item).max(50) })
export const qtyBody = z.object({ qty: qty(0) })
export const variantParams = z.object({ variant: id })
export const productParams = z.object({ product: id })
export const addressBody = z.object({
  name: text(80), phone: z.string('This field is required.').trim().regex(/^9[678]\d{8}$/, 'Enter a valid 10-digit mobile number.'),
  line: text(200), city: text(80), district: text(40),
})
