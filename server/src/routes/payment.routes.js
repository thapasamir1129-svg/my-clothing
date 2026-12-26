import { Router } from 'express'
import * as c from '../controllers/payment.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { limitRequests } from '../middleware/security.js'
import { validate } from '../middleware/validate.js'
import * as v from '../validators/payment.validators.js'

const MINUTE = 60 * 1000

export function createPaymentRoutes() {
  const routes = Router()
  routes.post('/start', limitRequests({ windowMs: 10 * MINUTE, limit: 30 }), requireAuth, requireRole('customer'), validate({ body: v.startBody }), c.postStart)
  routes.post('/start/guest', limitRequests({ windowMs: 15 * MINUTE, limit: 20 }), validate({ body: v.guestStartBody }), c.postGuestStart)
  // The key is a random address that only the payer's browser and the provider know.
  routes.post('/:key/check', limitRequests({ windowMs: 10 * MINUTE, limit: 60 }), validate({ params: v.keyParams }), c.postCheck)
  return routes
}
