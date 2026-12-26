import { z } from 'zod'
import { trackBody } from './checkout.validators.js'
import { numberParams } from './order.validators.js'

const id = z.string().regex(/^[0-9a-f]{24}$/i, 'Not a valid ID.').toLowerCase()
const MAX_BYTES = 1_000_000
const starts = { png: (b) => b.subarray(0, 4).toString('hex') === '89504e47', jpeg: (b) => b.subarray(0, 3).toString('hex') === 'ffd8ff', webp: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' }

// A picture sent as text (a data URL). The first bytes are checked too, so another kind of file cannot be passed off as a picture.
const picture = z.string().max(1_400_000, 'Use a picture under 1 MB.').transform((text, ctx) => {
  const [start, kind] = text.slice(0, 40).match(/^data:image\/(png|jpeg|webp);base64,/) || []
  const data = start && Buffer.from(text.slice(start.length), 'base64')
  if (data && data.length <= MAX_BYTES && starts[kind](data)) return { type: `image/${kind}`, data }
  ctx.addIssue({ code: 'custom', message: data?.length > MAX_BYTES ? 'Use a picture under 1 MB.' : 'Choose a JPG, PNG or WebP picture.' })
  return z.NEVER
})

export const qrBody = z.object({ accountName: z.string('This field is required.').trim().min(1, 'This field is required.').max(80, 'Use 80 characters or fewer.'), image: picture.optional() })
export const proofBody = z.object({
  // Spaces, dashes and small letters make no difference, so the same ID cannot be used again by writing it another way.
  transactionId: z.string('This field is required.').max(80, 'Enter the transaction ID from your payment receipt.').transform((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, ''))
    .pipe(z.string().regex(/^[A-Z0-9]{6,40}$/, 'Enter the transaction ID from your payment receipt.')),
  image: picture.optional(),
})
export const guestProofBody = trackBody.extend({ part: id, ...proofBody.shape })
export const decisionBody = z.object({ proof: id, status: z.enum(['confirmed', 'rejected']), note: z.string().trim().max(300, 'Use 300 characters or fewer.').default('') })
  .refine((b) => b.status !== 'rejected' || b.note, { path: ['note'], message: 'Tell the buyer why.' })
export const partParams = numberParams.extend({ id })
export const imageParams = z.object({ id })
