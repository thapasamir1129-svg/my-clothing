import { ACCESS_COOKIE } from '../middleware/auth.js'
import { isLimited } from '../middleware/demo.js'
import * as auth from '../services/auth.service.js'
import { logEmailError } from '../services/email.service.js'
import * as sessions from '../services/session.service.js'
import { ApiError } from '../utils/ApiError.js'

const REFRESH_COOKIE = 'mc_refresh'
const config = (req) => req.app.get('config')
// httpOnly: page scripts cannot read the cookies. The refresh cookie is only sent to the auth addresses.
const cookie = (req, path) => ({ httpOnly: true, sameSite: 'lax', secure: config(req).secureCookies, path })
const accessCookie = (req) => cookie(req, '/api/v1')
const refreshCookie = (req) => cookie(req, '/api/v1/auth')

// demo tells the website to explain the limits. The server applies them either way.
const view = (req, user) => ({ ...user.toPublic(), ...(isLimited(req, user) && { demo: true }) })

function sendSession(req, res, { session, user, refreshToken }, status = 200) {
  res.cookie(ACCESS_COOKIE, sessions.signAccess(session, config(req).jwtSecret), { ...accessCookie(req), maxAge: sessions.ACCESS_MS })
  if (refreshToken) res.cookie(REFRESH_COOKIE, refreshToken, { ...refreshCookie(req), maxAge: sessions.SESSION_MS })
  res.status(status).json({ data: view(req, user) })
}

function clearCookies(req, res) {
  res.clearCookie(ACCESS_COOKIE, accessCookie(req))
  res.clearCookie(REFRESH_COOKIE, refreshCookie(req))
}

export async function register(req, res) {
  const user = await auth.registerUser(req.valid.body)
  sendSession(req, res, { user, ...(await sessions.startSession(user._id)) }, 201)
}

export async function login(req, res) {
  const user = await auth.checkLogin(req.valid.body)
  sendSession(req, res, { user, ...(await sessions.startSession(user._id)) })
}

// Guests get null rather than an error. A 401 tells the website to try /refresh.
export async function me(req, res) {
  const found = await sessions.findSignedIn(req.cookies[ACCESS_COOKIE], config(req).jwtSecret)
  if (!found && req.cookies[REFRESH_COOKIE]) throw new ApiError(401, 'NOT_SIGNED_IN', 'Log in to continue.')
  res.json({ data: found ? view(req, found.user) : null })
}

export async function refresh(req, res) {
  const token = req.cookies[REFRESH_COOKIE]
  const result = token && (await sessions.refreshSession(token))
  if (!result) {
    clearCookies(req, res)
    throw new ApiError(401, 'SESSION_ENDED', 'Your session has ended. Log in again.')
  }
  sendSession(req, res, result)
}

export async function logout(req, res) {
  if (req.cookies[REFRESH_COOKIE]) await sessions.endSession(req.cookies[REFRESH_COOKIE])
  clearCookies(req, res)
  res.json({ data: null })
}

export async function updateProfile(req, res) {
  Object.assign(req.user, req.valid.body)
  await req.user.save()
  res.json({ data: req.user.toPublic() })
}

export async function changePassword(req, res) {
  await auth.changePassword(req.user._id, req.session._id, req.valid.body)
  res.json({ data: null })
}

// Replies before looking anything up, so neither the answer nor its timing shows whether the email has an account.
export function forgotPassword(req, res) {
  res.json({ data: null })
  auth.sendResetLink(req.valid.body.email, config(req)).catch((error) => logEmailError('Reset email', error))
}

export async function resetPassword(req, res) {
  await auth.resetPassword(req.valid.body)
  clearCookies(req, res)
  res.json({ data: null })
}
