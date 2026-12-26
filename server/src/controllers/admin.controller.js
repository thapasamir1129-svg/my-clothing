import * as payments from '../services/payment.service.js'
import * as orders from '../services/admin-order.service.js'
import * as complaints from '../services/complaint.service.js'
import * as coupons from '../services/coupon.service.js'
import * as returns from '../services/return.service.js'
import * as reviews from '../services/review.service.js'
import * as earnings from '../services/earnings.service.js'
import * as site from '../services/site.service.js'
import { getMarketplaceStats, setCommissionRate } from '../services/stats.service.js'
import { isLimited } from '../middleware/demo.js'
import { ApiError } from '../utils/ApiError.js'
import * as categories from '../services/category.service.js'
import * as products from '../services/product.service.js'
import { listShops, reviewShop } from '../services/seller.service.js'
import { listUsers, setUserStatus } from '../services/user.service.js'

export async function getUsers(req, res) {
  res.json(await listUsers(req.valid.query))
}

export async function putUserStatus(req, res) {
  const user = await setUserStatus(req.user._id, req.valid.params.id, req.valid.body.status)
  res.json({ data: user.toPublic() })
}

const withOwner = (shop) => ({ ...shop.toPrivate(), owner: shop.user?.toPublic() ?? null })
export const getSellers = async (req, res) => res.json({ data: (await listShops()).map(withOwner) })
export const putSellerStatus = async (req, res) => res.json({ data: withOwner(await reviewShop(req.user._id, req.valid.params.id, req.valid.body)) })

export const getProducts = async (req, res) => res.json(await products.listProducts({}, req.valid.query))
export async function patchProduct(req, res) {
  const product = await products.updateProduct({}, req.valid.params.id, req.valid.body, req.app.get('config'))
  await products.recordAdmin(req.user._id, 'product.edited', product.id)
  res.json({ data: product })
}
export async function putProductHidden(req, res) {
  const product = await products.setHidden(req.valid.params.id, req.valid.body.hidden)
  await products.recordAdmin(req.user._id, product.hidden ? 'product.hidden' : 'product.shown', product.id)
  res.json({ data: product })
}
export async function deleteProduct(req, res) {
  await products.deleteProduct({}, req.valid.params.id)
  await products.recordAdmin(req.user._id, 'product.deleted', req.valid.params.id)
  res.json({ data: null })
}

export async function postCategory(req, res) {
  const { id, name, slug } = await categories.addCategory(req.valid.body)
  res.status(201).json({ data: { id, name, slug } })
}
export async function deleteCategory(req, res) {
  await categories.removeCategory(req.valid.params.id)
  res.json({ data: null })
}

export async function putCommission(req, res) {
  const shop = await setCommissionRate(req.user._id, req.valid.params.id, req.valid.body.rate)
  if (!shop) throw new ApiError(404, 'NOT_FOUND', 'That shop was not found.')
  res.json({ data: withOwner(shop) })
}

export const getStats = async (req, res) => res.json({ data: await getMarketplaceStats() })
// Searching by phone or name would let the demo admin find out the hidden details piece by piece.
export const getOrders = async (req, res) => res.json(await orders.listOrders({ ...req.valid.query, numberOnly: isLimited(req) }))
export const getOrder = async (req, res) => res.json({ data: await orders.getOrder(req.valid.params.number) })
export const putCancelled = async (req, res) => res.json({ data: await orders.cancelPart(req.user._id, req.valid.params.number, req.valid.params.id, req.valid.body.reason, req.app.get('config').sendEmail) })
export const getAttention = async (req, res) => res.json({ data: await payments.listAttention() })
export const putPaymentRefunded = async (req, res) => res.json({ data: await payments.recordPaymentRefund(req.user._id, req.valid.params.id, req.valid.body.reference) })
export const getRefunds = async (req, res) => res.json(await orders.listRefunds(req.valid.query))
export const putRefunded = async (req, res) => res.json({ data: await orders.recordRefund(req.user._id, req.valid.params.id, req.valid.body.reference) })
export const getPayouts = async (req, res) => res.json(await earnings.listPayouts(req.valid.query))
export const putPayoutStatus = async (req, res) => res.json({ data: await earnings.settlePayout(req.user._id, req.valid.params.id, req.valid.body) })

export const getComplaints = async (req, res) => res.json(await complaints.listComplaints(req.valid.query))
export const putAnswer = async (req, res) => res.json({ data: await complaints.answerComplaint(req.user._id, req.valid.params.id, req.valid.body, req.app.get('config').sendEmail) })

export const getSettings = async (req, res) => res.json({ data: await site.getAdminSettings() })
export const putSettings = async (req, res) => res.json({ data: await site.saveSettings(req.user._id, req.valid.body) })
export const getBanners = async (req, res) => res.json({ data: await site.listBanners() })
export const postBanner = async (req, res) => res.status(201).json({ data: await site.addBanner(req.user._id, req.valid.body) })
export const patchBanner = async (req, res) => res.json({ data: await site.changeBanner(req.user._id, req.valid.params.id, req.valid.body) })
export async function deleteBanner(req, res) {
  await site.removeBanner(req.user._id, req.valid.params.id)
  res.json({ data: null })
}

export const getCoupons = async (req, res) => res.json({ data: await coupons.listCoupons({}) })
export const postCoupon = async (req, res) => res.status(201).json({ data: await coupons.addCoupon(null, req.valid.body) })
export const patchCoupon = async (req, res) => res.json({ data: await coupons.switchCoupon({}, req.valid.params.id, req.valid.body.active) })
export async function deleteCoupon(req, res) {
  await coupons.removeCoupon({}, req.valid.params.id)
  res.json({ data: null })
}

export const getReturns = async (req, res) => res.json(await returns.listReturns(req.valid.query))
export const putReturn = async (req, res) => res.json({ data: await returns.settleReturn(req.user._id, req.valid.params.id, req.valid.body) })
export const getReviews = async (req, res) => res.json(await reviews.listAllReviews(req.valid.query))
export async function putReviewHidden(req, res) {
  await reviews.moderateReview(req.user._id, req.valid.params.id, req.valid.body.hidden)
  res.json({ data: null })
}
export async function deleteReview(req, res) {
  await reviews.moderateReview(req.user._id, req.valid.params.id, null)
  res.json({ data: null })
}
