import { findShop } from '../services/seller.service.js'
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

// Loads the seller's shop into req.shop. requireShop('approved') also checks its status.
export const requireShop = (status) => async (req, res, next) => {
  req.shop = await findShop(req.user._id)
  if (!req.shop) throw new ApiError(403, 'NO_SHOP', 'Apply for a shop first.')
  if (status && req.shop.status !== status) throw new ApiError(403, 'SHOP_NOT_APPROVED', 'Your shop has not been approved yet.')
  next()
}
