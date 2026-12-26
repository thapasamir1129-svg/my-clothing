import { z } from 'zod'
import { trackBody } from './checkout.validators.js'

const method = z.enum(['esewa', 'khalti'], 'Choose eSewa or Khalti.').optional() // left out: the one chosen at the checkout
export const startBody = trackBody.pick({ number: true }).extend({ method })
export const guestStartBody = trackBody.extend({ method })
export const keyParams = z.object({ key: z.uuid('Not a valid payment.') })
