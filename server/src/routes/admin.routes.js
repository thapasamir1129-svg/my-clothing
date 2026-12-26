import { Router } from 'express'
import * as admin from '../controllers/admin.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { limitDemoAdmin } from '../middleware/demo.js'
import { validate } from '../middleware/validate.js'
import * as c from '../validators/catalog.validators.js'
import * as k from '../validators/checkout.validators.js'
import * as a from '../validators/admin.validators.js'
import { numberParams } from '../validators/order.validators.js'
import * as v from '../validators/user.validators.js'

export function createAdminRoutes() {
  const routes = Router()
  routes.use(requireAuth, requireRole('admin'), limitDemoAdmin) // covers every address below
  routes.get('/users', validate({ query: v.listUsersQuery }), admin.getUsers)
  routes.put('/users/:id/status', validate({ params: v.userParams, body: v.statusBody }), admin.putUserStatus)

  routes.get('/sellers', admin.getSellers)
  routes.put('/sellers/:id/status', validate({ params: c.idParams, body: c.reviewBody }), admin.putSellerStatus)

  routes.get('/products', validate({ query: c.pageQuery }), admin.getProducts)
  routes.patch('/products/:id', validate({ params: c.idParams, body: c.productChanges }), admin.patchProduct)
  routes.put('/products/:id/hidden', validate({ params: c.idParams, body: c.hiddenBody }), admin.putProductHidden)
  routes.delete('/products/:id', validate({ params: c.idParams }), admin.deleteProduct)

  routes.post('/categories', validate({ body: c.categoryBody }), admin.postCategory)
  routes.delete('/categories/:id', validate({ params: c.idParams }), admin.deleteCategory)

  routes.put('/sellers/:id/commission', validate({ params: c.idParams, body: a.commissionBody }), admin.putCommission)
  routes.get('/stats', admin.getStats)
  routes.get('/orders', validate({ query: a.ordersQuery }), admin.getOrders)
  routes.get('/orders/:number', validate({ params: numberParams }), admin.getOrder)
  routes.put('/orders/:number/parts/:id/cancelled', validate({ params: a.partParams, body: a.cancelBody }), admin.putCancelled)
  routes.get('/refunds', validate({ query: c.pageQuery }), admin.getRefunds)
  routes.put('/refunds/:id/refunded', validate({ params: c.idParams, body: a.referenceBody }), admin.putRefunded)
  routes.get('/payments/attention', admin.getAttention)
  routes.put('/payments/:id/refunded', validate({ params: c.idParams, body: a.referenceBody }), admin.putPaymentRefunded)
  routes.get('/payouts', validate({ query: a.payoutsQuery }), admin.getPayouts)
  routes.put('/payouts/:id/status', validate({ params: c.idParams, body: a.settleBody }), admin.putPayoutStatus)

  routes.get('/complaints', validate({ query: a.complaintsQuery }), admin.getComplaints)
  routes.put('/complaints/:id', validate({ params: c.idParams, body: a.answerBody }), admin.putAnswer)

  routes.get('/settings', admin.getSettings)
  routes.put('/settings', validate({ body: a.settingsBody }), admin.putSettings)
  routes.get('/banners', admin.getBanners)
  routes.post('/banners', validate({ body: a.bannerBody }), admin.postBanner)
  routes.patch('/banners/:id', validate({ params: c.idParams, body: a.bannerChanges }), admin.patchBanner)
  routes.delete('/banners/:id', validate({ params: c.idParams }), admin.deleteBanner)

  routes.get('/coupons', admin.getCoupons)
  routes.post('/coupons', validate({ body: k.couponBody }), admin.postCoupon)
  routes.patch('/coupons/:id', validate({ params: c.idParams, body: k.activeBody }), admin.patchCoupon)
  routes.delete('/coupons/:id', validate({ params: c.idParams }), admin.deleteCoupon)
  routes.get('/returns', validate({ query: c.pageQuery }), admin.getReturns)
  routes.put('/returns/:id/status', validate({ params: c.idParams, body: k.settleReturnBody }), admin.putReturn)
  routes.get('/reviews', validate({ query: c.pageQuery }), admin.getReviews)
  routes.put('/reviews/:id/hidden', validate({ params: c.idParams, body: c.hiddenBody }), admin.putReviewHidden)
  routes.delete('/reviews/:id', validate({ params: c.idParams }), admin.deleteReview)
  return routes
}
