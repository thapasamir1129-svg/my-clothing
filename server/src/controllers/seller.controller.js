import * as coupons from '../services/coupon.service.js'
import * as reviews from '../services/review.service.js'
import * as earnings from '../services/earnings.service.js'
import * as orders from '../services/order.service.js'
import * as products from '../services/product.service.js'
import * as sellers from '../services/seller.service.js'
import { signUpload } from '../services/upload.service.js'

const config = (req) => req.app.get('config')
const mine = (req) => ({ seller: req.shop._id }) // every product query below is limited to this shop

export const apply = async (req, res) => res.status(201).json({ data: (await sellers.applyForShop(req.user._id, req.valid.body)).toPrivate() })
export const getShop = async (req, res) => res.json({ data: (await sellers.findShop(req.user._id))?.toPrivate() ?? null })
export const patchShop = async (req, res) => res.json({ data: (await sellers.updateShop(req.shop, req.valid.body)).toPrivate() })
export const resubmit = async (req, res) => res.json({ data: (await sellers.resubmitShop(req.shop, req.valid.body)).toPrivate() })

export const getProducts = async (req, res) => res.json(await products.listProducts(mine(req), req.valid.query))
export const postProduct = async (req, res) => res.status(201).json({ data: await products.createProduct(req.shop, req.valid.body, config(req)) })
export const patchProduct = async (req, res) => res.json({ data: await products.updateProduct(mine(req), req.valid.params.id, req.valid.body, config(req)) })
export const putStock = async (req, res) => res.json({ data: await products.setStock(mine(req), req.valid.params.id, req.valid.body.variants) })
export async function deleteProduct(req, res) {
  await products.deleteProduct(mine(req), req.valid.params.id)
  res.json({ data: null })
}
export const postUpload = (req, res) => res.json({ data: signUpload(req.shop._id, config(req)) })

export const getStats = async (req, res) => res.json({ data: await earnings.getStats(req.shop) })
export const getOrders = async (req, res) => res.json(await orders.listSellerOrders(req.shop._id, req.valid.query))
export const getOrder = async (req, res) => res.json({ data: await orders.getSellerOrder(req.shop._id, req.valid.params.number) })
export const putOrderStatus = async (req, res) => res.json({ data: await orders.moveSellerOrder(req.shop, req.valid.params.number, req.valid.body.status, config(req)) })
export const getEarnings = async (req, res) => res.json({ data: await earnings.getEarnings(req.shop._id) })
export const postPayout = async (req, res) => res.status(201).json({ data: await earnings.requestPayout(req.shop) })

export const getCoupons = async (req, res) => res.json({ data: await coupons.listCoupons(mine(req)) })
export const postCoupon = async (req, res) => res.status(201).json({ data: await coupons.addCoupon(req.shop._id, req.valid.body) })
export const patchCoupon = async (req, res) => res.json({ data: await coupons.switchCoupon(mine(req), req.valid.params.id, req.valid.body.active) })
export async function deleteCoupon(req, res) {
  await coupons.removeCoupon(mine(req), req.valid.params.id)
  res.json({ data: null })
}

export const getReviews = async (req, res) => res.json({ data: await reviews.listForSeller(req.shop._id) })
export async function putReply(req, res) {
  await reviews.replyToReview(req.shop._id, req.valid.params.id, req.valid.body.text)
  res.json({ data: null })
}
export async function putAnswer(req, res) {
  await reviews.answerQuestion(req.shop._id, req.valid.params.id, req.valid.body.text)
  res.json({ data: null })
}
