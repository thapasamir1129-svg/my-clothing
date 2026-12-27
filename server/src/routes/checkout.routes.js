import { Router } from 'express'
import * as c from '../controllers/checkout.controller.js'
import * as qr from '../controllers/qr.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { limitDemoSeller } from '../middleware/demo.js'
import { limitRequests } from '../middleware/security.js'
import { validate } from '../middleware/validate.js'
import { pageQuery } from '../validators/catalog.validators.js'
import * as v from '../validators/checkout.validators.js'
import { numberParams } from '../validators/order.validators.js'
import * as q from '../validators/qr.validators.js'

const MINUTE = 60 * 1000

export function createCheckoutRoutes() {
  const routes = Router()
  const customer = [requireAuth, requireRole('customer')]
  const placing = limitRequests({ windowMs: 10 * MINUTE, limit: 30 })
  routes.post('/checkout/quote', validate({ body: v.quoteBody }), c.postQuote)
  // Guests have their own address. If a customer's login has run out, /orders asks for it again instead of quietly making a guest order.
  routes.post('/orders/guest', placing, validate({ body: v.orderBody }), c.postGuestOrder)
  routes.post('/orders/track', limitRequests({ windowMs: 15 * MINUTE, limit: 20 }), validate({ body: v.trackBody }), c.postTrack)
  routes.post('/orders', placing, ...customer, validate({ body: v.orderBody }), c.postOrder)
  routes.get('/orders', ...customer, validate({ query: pageQuery }), c.getOrders)
  routes.get('/orders/:number', ...customer, validate({ params: numberParams }), c.getOrder)
  routes.put('/orders/:number/parts/:id/cancelled', ...customer, validate({ params: v.myPartParams }), c.putCancelled)
  routes.post('/orders/:number/parts/:id/return', ...customer, validate({ params: v.myPartParams, body: v.returnBody }), c.postReturn)
  const sending = limitRequests({ windowMs: 15 * MINUTE, limit: 20 })
  routes.post('/orders/guest/proof', sending, validate({ body: q.guestProofBody }), qr.postGuestProof)
  routes.post('/orders/:number/parts/:id/proof', sending, ...customer, validate({ params: q.partParams, body: q.proofBody }), qr.postProof)
  routes.get('/proofs/:id/image', requireAuth, validate({ params: q.imageParams }), qr.getProofImage)
  routes.get('/returns', ...customer, c.getReturns)

  const product = validate({ params: v.productIdParams })
  routes.get('/products/:id/opinions', product, c.getOpinions)
  routes.get('/products/:id/mine', ...customer, product, c.getMyPart)
  routes.post('/products/:id/reviews', ...customer, validate({ params: v.productIdParams, body: v.reviewBody }), c.postReview)
  routes.post('/products/:id/questions', limitRequests({ windowMs: 60 * MINUTE, limit: 20 }), ...customer, validate({ params: v.productIdParams, body: v.questionBody }), c.postQuestion)
  routes.put('/products/:id/waiting', ...customer, product, c.putWaiting)

  routes.get('/notifications', requireAuth, c.getNotifications)
  routes.get('/notifications/unread', requireAuth, c.getUnread)
  routes.put('/notifications/read', requireAuth, limitDemoSeller, c.putRead)
  return routes
}
