import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { Session } from '../models/Session.js'
import { User } from '../models/User.js'
import { ApiError } from '../utils/ApiError.js'
import { endAllSessions, hashToken, newToken } from './session.service.js'

const ROUNDS = 12
const RESET_MS = 30 * 60_000
export const hashPassword = (password) => bcrypt.hash(password, ROUNDS)
const unusedHash = bcrypt.hashSync(newToken(), ROUNDS)

export async function registerUser({ password, ...details }) {
  if (await User.exists({ email: details.email })) throw emailTaken()
  try {
    return await User.create({ ...details, passwordHash: await hashPassword(password) })
  } catch (error) {
    if (error.code === 11000) throw emailTaken() // two sign-ups at the same moment
    throw error
  }
}
const emailTaken = () => new ApiError(409, 'EMAIL_TAKEN', 'An account with that email already exists.', { email: 'An account with that email already exists.' })

export async function checkLogin({ email, password, role }) {
  const user = await User.findOne({ email }).select('+passwordHash')
  // Always compare a password, so response time does not reveal which emails have accounts.
  const matches = await bcrypt.compare(password, user?.passwordHash || unusedHash)
  if (!user || !matches) throw new ApiError(401, 'BAD_LOGIN', 'Email or password is not correct.', { password: 'Email or password is not correct.' })
  if (user.status !== 'active') throw new ApiError(403, 'SUSPENDED', 'This account is suspended. Contact support.', { email: 'This account is suspended. Contact support.' })
  // Said only after the right password, so nobody can find out what kind of account an email has. Admins may use either choice.
  if (role && user.role !== 'admin' && user.role !== role) {
    const message = user.role === 'seller' ? 'This is a seller account. Choose Seller above to log in.' : 'This is a customer account. Choose Customer above to log in.'
    throw new ApiError(403, 'WRONG_ACCOUNT_TYPE', message, { email: message })
  }
  return user
}

export async function changePassword(userId, sessionId, { current, password }) {
  const user = await User.findById(userId).select('+passwordHash')
  if (!(await bcrypt.compare(current, user.passwordHash))) throw new ApiError(422, 'VALIDATION', 'Current password is not correct.', { current: 'Current password is not correct.' })
  user.passwordHash = await hashPassword(password)
  await user.save()
  // Sign out every other browser.
  await Session.deleteMany({ user: userId, _id: mongoose.trusted({ $ne: sessionId }) })
}

export async function sendResetLink(email, { clientUrl, sendEmail }) {
  const token = newToken()
  const user = await User.findOneAndUpdate({ email, status: 'active' }, { resetTokenHash: hashToken(token), resetExpiresAt: new Date(Date.now() + RESET_MS) })
  if (!user) return
  await sendEmail({
    to: user.email,
    subject: 'Reset your My Clothing password',
    // After # so the token is not sent to servers or saved in their logs.
    text: `Hello ${user.name},\n\nOpen this link within 30 minutes to choose a new password:\n${clientUrl}/reset-password#${token}\n\nIf you did not ask for this, ignore this email. Your password has not changed.`,
  })
}

export async function resetPassword({ token, password }) {
  const passwordHash = await hashPassword(password)
  const user = await User.findOneAndUpdate(
    { resetTokenHash: hashToken(token), resetExpiresAt: mongoose.trusted({ $gt: new Date() }) },
    { $set: { passwordHash }, $unset: { resetTokenHash: 1, resetExpiresAt: 1 } }, // works once only
  )
  if (!user) throw new ApiError(400, 'BAD_RESET_LINK', 'This link has expired or was already used. Ask for a new one.')
  await endAllSessions(user._id)
}
