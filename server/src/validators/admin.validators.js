import { z } from 'zod'
import { idParams, pageQuery } from './catalog.validators.js'
import { numberParams } from './order.validators.js'

const text = (max) => z.string('This field is required.').trim().min(1, 'This field is required.').max(max, `Use ${max} characters or fewer.`)
const paisa = z.number('Enter a whole number, 0 or more.').int('Enter a whole number, 0 or more.').min(0, 'Enter a whole number, 0 or more.').max(100_000_000, 'This number is too high.')
const email = z.string('Enter a valid email address.').trim().toLowerCase().max(200).pipe(z.email('Enter a valid email address.'))
const rate = (max) => z.number('Enter a percent.').min(0, `Enter a percent from 0 to ${max}.`).max(max, `Enter a percent from 0 to ${max}.`)
// Only pages of this website, so a banner can never send shoppers somewhere else.
const link = z.string().trim().max(300).regex(/^\/(?![/\\])[^\s\\]*$/, 'Start the link with / (for example /shop).')

export const settingsBody = z.object({
  announcement: z.string().trim().max(150, 'Use 150 characters or fewer.'), supportEmail: email,
  feeValley: paisa, feeOutside: paisa, freeFrom: paisa, commissionRate: rate(50),
})
export const bannerBody = z.object({ title: text(80), text: text(200), link })
export const bannerChanges = bannerBody.extend({ active: z.boolean() }).partial()
export const commissionBody = z.object({ rate: rate(50).nullable() })

const STATUSES = ['pending', 'accepted', 'processing', 'partly_shipped', 'shipped', 'partly_delivered', 'delivered', 'cancelled', 'returned']
export const ordersQuery = pageQuery.extend({ status: z.enum(STATUSES).optional(), q: z.string().trim().max(100).optional() })
export const partParams = numberParams.extend({ id: idParams.shape.id })
export const cancelBody = z.object({ reason: text(300) })
export const referenceBody = z.object({ reference: text(100) })

export const payoutsQuery = pageQuery.extend({ status: z.enum(['requested', 'paid', 'rejected']).optional() })
export const settleBody = z.discriminatedUnion('status', [
  z.object({ status: z.literal('paid'), reference: text(100) }),
  z.object({ status: z.literal('rejected'), note: text(300) }),
])

export const complaintsQuery = pageQuery.extend({ status: z.enum(['open', 'resolved', 'all']).default('all') })
export const answerBody = z.object({ reply: text(2000), status: z.enum(['open', 'resolved']) }).partial().refine((b) => b.reply || b.status, { path: ['reply'], message: 'Write a reply.' })

const atLeast = (min, max) => text(max).refine((s) => !s || s.length >= min, `Use at least ${min} characters.`)
export const messageBody = z.object({ subject: atLeast(3, 120), text: atLeast(10, 2000) })
export const contactBody = messageBody.extend({ from: text(80), email })
export const subscribeBody = z.object({ email })
