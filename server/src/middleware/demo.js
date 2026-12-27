import { DEMO_EMAILS } from '../config/demo.js'
import { ApiError } from '../utils/ApiError.js'

// Everybody knows the demo passwords. config.demoLimits is always on in production, so it cannot be forgotten.
// An admin made with "npm run create-admin" is not a demo account and is never limited.
export const isLimited = (req, user = req.user) => !!req.app.get('config').demoLimits && DEMO_EMAILS.has(user.email)

// Nobody may take a shared account over by changing its name or password.
export const lockDemo = (req, res, next) =>
  next(isLimited(req) ? new ApiError(403, 'DEMO_ACCOUNT', 'This is a shared demo account, so it cannot be changed.') : undefined)

export const HIDDEN = '(hidden in the demo)'
const PRIVATE = ['email', 'phone', 'mobile', 'pan', 'line', 'customer', 'holder', 'accountLast4', 'esewa', 'khalti']

// Hides visitors' personal details. The made-up people of the demo stay readable.
export function hidePersonal(value) {
  if (Array.isArray(value)) return value.map(hidePersonal)
  if (!value || typeof value !== 'object') return value
  if (DEMO_EMAILS.has(value.email) || DEMO_EMAILS.has(value.owner?.email)) return value
  const person = 'email' in value || 'phone' in value // products and shops have a name too, and those may stay
  const secret = [...PRIVATE, ...(person ? ['name'] : []), ...('from' in value ? ['from', 'text', 'reply'] : [])]
  return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, secret.includes(key) && typeof v === 'string' && v ? HIDDEN : hidePersonal(v)]))
}

const hideInAnswers = (res) => {
  const send = res.json.bind(res)
  res.json = (body) => send(hidePersonal(JSON.parse(JSON.stringify(body))))
}
// For seller addresses that show buyers.
export const hideBuyers = (req, res, next) => { if (isLimited(req)) hideInAnswers(res); next() }

// The demo seller may look at everything in its shop and change nothing. Also guards addresses that other roles share.
export const limitDemoSeller = (req, res, next) =>
  next(req.user.role === 'seller' && req.method !== 'GET' && isLimited(req)
    ? new ApiError(403, 'DEMO_READ_ONLY', 'The demo seller can look at everything, but cannot change anything.') : undefined)

// The demo admin may look at everything and change nothing.
export function limitDemoAdmin(req, res, next) {
  if (!isLimited(req)) return next()
  if (req.method !== 'GET') return next(new ApiError(403, 'DEMO_READ_ONLY', 'The demo admin can look at everything, but cannot change anything.'))
  hideInAnswers(res)
  next()
}
