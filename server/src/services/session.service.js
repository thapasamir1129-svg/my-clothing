import { createHash, randomBytes } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { Session } from '../models/Session.js'

export const ACCESS_MS = 15 * 60_000
export const SESSION_MS = 30 * 24 * 60 * 60_000
const REUSE_GRACE_MS = 30_000

export const newToken = () => randomBytes(32).toString('hex')
export const hashToken = (token) => createHash('sha256').update(token).digest('hex')

export const signAccess = (session, secret) =>
  jwt.sign({ sid: String(session._id) }, secret, { algorithm: 'HS256', expiresIn: ACCESS_MS / 1000 })

function readAccess(token, secret) {
  try { return jwt.verify(token, secret, { algorithms: ['HS256'] }).sid } catch { return null }
}

export async function startSession(userId) {
  const refreshToken = newToken()
  const session = await Session.create({ user: userId, tokenHash: hashToken(refreshToken), expiresAt: new Date(Date.now() + SESSION_MS) })
  return { session, refreshToken }
}

// Reads the user from the database each time, so a suspension or role change applies at once.
export async function findSignedIn(accessToken, secret) {
  const sid = accessToken && readAccess(accessToken, secret)
  if (!sid) return null
  const session = await Session.findById(sid).populate('user')
  if (!session?.user || session.expiresAt < new Date() || session.user.status !== 'active') return null
  return { session, user: session.user }
}

// Swaps the refresh token for a new one. A token that was already swapped is a sign it was stolen,
// so the session ends. The short grace period covers two tabs refreshing at the same moment.
export async function refreshSession(refreshToken) {
  const tokenHash = hashToken(refreshToken)
  const next = newToken()
  const session = await Session.findOneAndUpdate(
    { tokenHash },
    { tokenHash: hashToken(next), previousHash: tokenHash, rotatedAt: new Date(), expiresAt: new Date(Date.now() + SESSION_MS) },
    { returnDocument: 'after' },
  ).populate('user')
  if (session) {
    if (session.user?.status === 'active') return { session, user: session.user, refreshToken: next }
    await Session.deleteOne({ _id: session._id })
    return null
  }
  const used = await Session.findOne({ previousHash: tokenHash }).populate('user')
  if (!used) return null
  if (Date.now() - used.rotatedAt.getTime() < REUSE_GRACE_MS && used.user?.status === 'active') return { session: used, user: used.user }
  await Session.deleteOne({ _id: used._id })
  return null
}

export const endSession = (refreshToken) => Session.deleteOne({ tokenHash: hashToken(refreshToken) })
export const endAllSessions = (userId) => Session.deleteMany({ user: userId })
