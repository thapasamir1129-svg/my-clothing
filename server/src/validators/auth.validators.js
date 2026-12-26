import { z } from 'zod'

const name = z.string('Enter your name.').trim().min(1, 'Enter your name.').max(80, 'Use 80 characters or fewer.')
const email = z.string('Enter a valid email address.').trim().toLowerCase().max(254, 'Enter a valid email address.').pipe(z.email('Enter a valid email address.'))
const phone = z.string('Enter a mobile number.').trim().regex(/^9[678]\d{8}$/, 'Enter a 10-digit mobile number starting 96, 97 or 98.')
const password = z.string('Enter a password.').min(8, 'Use at least 8 characters.')
  .refine((p) => Buffer.byteLength(p) <= 72, 'Use a shorter password.') // bcrypt ignores anything after 72 bytes
const typed = z.string('This field is required.').min(1, 'This field is required.').max(200, 'This is too long.')

// Admin is deliberately not a choice here.
const accountType = z.enum(['customer', 'seller'])
export const registerBody = z.object({ name, email, phone, password, role: accountType.default('customer') })
// role is only the choice made on the login page. It is compared with the saved account and never gives any rights.
export const loginBody = z.object({ email, password: typed, role: accountType.optional() })
export const profileBody = z.object({ name, phone })
export const changePasswordBody = z.object({ current: typed, password })
export const forgotBody = z.object({ email })
export const resetBody = z.object({ token: typed, password })
