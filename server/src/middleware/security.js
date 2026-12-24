import { ipKeyGenerator, rateLimit } from 'express-rate-limit'
import { ApiError } from '../utils/ApiError.js'

const READ_ONLY = ['GET', 'HEAD', 'OPTIONS']

// Browsers always send Origin on requests that change data, so another website cannot act as a logged-in user.
// Tools such as Postman and payment providers send no Origin and are allowed through.
export const checkOrigin = (allowed) => (req, res, next) => {
  const { origin } = req.headers
  if (READ_ONLY.includes(req.method) || !origin || allowed.includes(origin)) return next()
  next(new ApiError(403, 'BAD_ORIGIN', 'This request came from a website that is not allowed.'))
}

export const limitRequests = ({ windowMs = 60_000, limit, ...options }) =>
  rateLimit({
    windowMs, limit, standardHeaders: 'draft-8', legacyHeaders: false, ...options,
    handler: (req, res, next) => next(new ApiError(429, 'TOO_MANY_REQUESTS', 'Too many requests. Please wait and try again.')),
  })

// Slows down password guessing: against one account, and across many accounts from one address.
export const limitFailedLogins = () => {
  const options = { windowMs: 15 * 60_000, skipSuccessfulRequests: true }
  return [
    limitRequests({ ...options, limit: 50 }),
    limitRequests({ ...options, limit: 10, keyGenerator: (req) => `${ipKeyGenerator(req.ip)} ${req.valid.body.email}` }),
  ]
}
