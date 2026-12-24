import { findSignedIn } from '../services/session.service.js'
import { ApiError } from '../utils/ApiError.js'

export const ACCESS_COOKIE = 'mc_access'

export async function requireAuth(req, res, next) {
  const found = await findSignedIn(req.cookies[ACCESS_COOKIE], req.app.get('config').jwtSecret)
  if (!found) throw new ApiError(401, 'NOT_SIGNED_IN', 'Log in to continue.')
  req.user = found.user
  req.session = found.session
  next()
}

// Use after requireAuth: requireRole('admin')
export const requireRole = (...roles) => (req, res, next) =>
  next(roles.includes(req.user.role) ? undefined : new ApiError(403, 'FORBIDDEN', 'Your account cannot do that.'))
