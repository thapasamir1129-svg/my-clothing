import { z } from 'zod'
import { slugify } from '../utils/slugify.js'
import { COLORS, GENDERS, SHOP_TYPES, SIZES } from '../config/catalog.js'

const text = (max) => z.string('This field is required.').trim().min(1, 'This field is required.').max(max, `Use ${max} characters or fewer.`)
const optionalText = (max) => z.string().trim().max(max, `Use ${max} characters or fewer.`)
const id = z.string().regex(/^[0-9a-f]{24}$/i, 'Choose one from the list.')
const paisa = z.number('Enter a price.').int('Use a whole number.').min(1, 'Enter a price above 0.').max(100_000_000, 'This price is too high.')
const stock = z.number('Enter a whole number, 0 or more.').int('Enter a whole number, 0 or more.').min(0, 'Enter a whole number, 0 or more.').max(100_000, 'This number is too high.')
const phone = z.string().trim().regex(/^(9[678]\d{8})?$/, 'Enter a valid 10-digit mobile number.')

export const idParams = z.object({ id })
export const slugParams = z.object({ slug: z.string().max(100) })
export const pageQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) })

const list = z.string().max(300).transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean)).optional()
const slugs = list.transform((all) => all?.map(slugify)) // names work as well as slugs
const price = z.coerce.number().int().min(0).optional()
const yes = z.literal('1').optional()
export const productQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(), section: z.string().max(100).transform(slugify).optional(), shop: z.string().max(100).optional(),
  ids: z.string().max(2500).transform((s) => s.split(',').filter(Boolean)).pipe(z.array(id).max(100)).optional(),
  category: slugs, sub: slugs,
  brand: list, size: list, color: list, gender: z.enum(['Men', 'Women', 'Kids']).optional(),
  min: price, max: price, rating: z.coerce.number().int().min(1).max(5).optional(), sale: yes, inStock: yes, sort: z.enum(['popular', 'newest', 'best', 'low', 'high', 'deal']).default('popular'),
})

export const productBody = z.object({
  name: text(120), brand: text(60), description: text(2000), sku: text(40).regex(/^[\w-]+$/, 'Use letters, numbers and dashes.').toUpperCase(),
  category: id, subcategory: id, gender: z.enum(GENDERS), price: paisa, discountPrice: paisa.nullable(),
  variants: z.array(z.object({ color: z.enum(COLORS), size: z.enum(SIZES), stock })).min(1, 'Choose at least one colour and size.')
    .refine((all) => new Set(all.map((v) => `${v.color}/${v.size}`)).size === all.length, 'Each colour and size can only be listed once.'),
  images: z.array(z.string().max(200)).max(4, 'Use up to 4 photos.'),
  fabric: text(200), care: optionalText(300), fit: optionalText(300), returns: text(300), shipping: text(300), flash: z.boolean(),
})
export const newProductBody = productBody.partial({ discountPrice: true, images: true, care: true, fit: true, flash: true }).transform((p) => ({ images: [], ...p }))
export const productChanges = productBody.partial()
export const stockBody = z.object({ variants: z.array(z.object({ id, stock })).min(1).max(250) })
export const hiddenBody = z.object({ hidden: z.boolean() })
export const categoryBody = z.object({ name: text(40), parent: id.optional() })

const pan = z.string('PAN is 9 digits.').trim().regex(/^\d{9}$/, 'PAN is 9 digits.')
const bank = z.object({
  bankName: text(80), holder: text(80), account: z.string().trim().regex(/^\d{8,20}$/, 'Enter 8 to 20 digits.'),
  esewa: phone.default(''), khalti: phone.default(''), mobile: optionalText(100).default(''),
})
const shop = { shopName: text(80), address: text(200), description: text(1000) }
export const applyBody = z.object({ ...shop, type: z.enum(SHOP_TYPES), pan, bank })
export const resubmitBody = z.object({ ...shop, pan })
export const shopChanges = z.object({ ...shop, bank: bank.partial({ account: true }) }).partial()
export const reviewBody = z.object({ status: z.enum(['approved', 'rejected']), note: optionalText(500).default('') })
  .refine((b) => b.status === 'approved' || b.note, { path: ['note'], message: 'Tell the seller what to fix.' })
