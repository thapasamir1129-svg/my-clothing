import { Router } from 'express'
import * as auth from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { lockDemo } from '../middleware/demo.js'
import { limitFailedLogins, limitRequests } from '../middleware/security.js'
import { validate } from '../middleware/validate.js'
import * as v from '../validators/auth.validators.js'

const MINUTE = 60_000

// A function, so each app (and each test) starts with fresh request counters.
export function createAuthRoutes() {
  const routes = Router()
  routes.post('/register', limitRequests({ windowMs: 60 * MINUTE, limit: 20 }), validate({ body: v.registerBody }), auth.register)
  routes.post('/login', validate({ body: v.loginBody }), ...limitFailedLogins(), auth.login)
  routes.post('/refresh', auth.refresh)
  routes.post('/logout', auth.logout)
  routes.post('/forgot-password', limitRequests({ windowMs: 15 * MINUTE, limit: 5 }), validate({ body: v.forgotBody }), auth.forgotPassword)
  routes.post('/reset-password', limitRequests({ windowMs: 15 * MINUTE, limit: 10 }), validate({ body: v.resetBody }), auth.resetPassword)
  routes.get('/me', auth.me)
  routes.patch('/me', requireAuth, lockDemo, validate({ body: v.profileBody }), auth.updateProfile)
  routes.put('/password', limitRequests({ windowMs: 15 * MINUTE, limit: 10 }), requireAuth, lockDemo, validate({ body: v.changePasswordBody }), auth.changePassword)
  return routes
}
