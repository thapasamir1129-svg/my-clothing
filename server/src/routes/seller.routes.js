import { Router } from 'express'
import * as qr from '../controllers/qr.controller.js'
import * as seller from '../controllers/seller.controller.js'
import { requireAuth, requireRole, requireShop } from '../middleware/auth.js'
import { hideBuyers, limitDemoSeller } from '../middleware/demo.js'
import { validate } from '../middleware/validate.js'
import * as v from '../validators/catalog.validators.js'
import * as k from '../validators/checkout.validators.js'
import * as o from '../validators/order.validators.js'
import * as q from '../validators/qr.validators.js'

export function createSellerRoutes() {
  const routes = Router()
  routes.use(requireAuth, requireRole('seller'), limitDemoSeller)
  routes.post('/apply', validate({ body: v.applyBody }), seller.apply)
  routes.get('/shop', seller.getShop)
  routes.post('/resubmit', requireShop(), validate({ body: v.resubmitBody }), seller.resubmit)

  routes.use(requireShop('approved')) // nothing below works until an admin approves the shop
  routes.patch('/shop', validate({ body: v.shopChanges }), seller.patchShop)
  routes.put('/qr', validate({ body: q.qrBody }), qr.putQr)
  routes.delete('/qr', qr.deleteQr)
  routes.get('/products', validate({ query: v.pageQuery }), seller.getProducts)
  routes.post('/products', validate({ body: v.newProductBody }), seller.postProduct)
  routes.patch('/products/:id', validate({ params: v.idParams, body: v.productChanges }), seller.patchProduct)
  routes.put('/products/:id/stock', validate({ params: v.idParams, body: v.stockBody }), seller.putStock)
  routes.delete('/products/:id', validate({ params: v.idParams }), seller.deleteProduct)
  routes.post('/uploads', seller.postUpload)

  routes.get('/stats', seller.getStats)
  routes.use('/orders', hideBuyers)
  routes.get('/orders', validate({ query: o.ordersQuery }), seller.getOrders)
  routes.get('/orders/:number', validate({ params: o.numberParams }), seller.getOrder)
  routes.put('/orders/:number/status', validate({ params: o.numberParams, body: o.sellerStepBody }), seller.putOrderStatus)
  routes.put('/orders/:number/payment', validate({ params: o.numberParams, body: q.decisionBody }), qr.putDecision)
  routes.get('/earnings', seller.getEarnings)
  routes.post('/payouts', seller.postPayout)

  routes.get('/coupons', seller.getCoupons)
  routes.post('/coupons', validate({ body: k.couponBody }), seller.postCoupon)
  routes.patch('/coupons/:id', validate({ params: v.idParams, body: k.activeBody }), seller.patchCoupon)
  routes.delete('/coupons/:id', validate({ params: v.idParams }), seller.deleteCoupon)
  routes.get('/reviews', seller.getReviews)
  routes.put('/reviews/:id/reply', validate({ params: v.idParams, body: k.replyBody }), seller.putReply)
  routes.put('/questions/:id/answer', validate({ params: v.idParams, body: k.replyBody }), seller.putAnswer)
  return routes
}
