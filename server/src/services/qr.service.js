import mongoose from 'mongoose'
import { QR_MINUTES, QR_OPEN, QR_TRIES } from '../config/orders.js'
import { Coupon } from '../models/Coupon.js'
import { Order } from '../models/Order.js'
import { PaymentProof } from '../models/PaymentProof.js'
import { Seller } from '../models/Seller.js'
import { StoredImage } from '../models/StoredImage.js'
import { SubOrder } from '../models/SubOrder.js'
import { ApiError } from '../utils/ApiError.js'
import { getMyOrder, publicOrder } from './customer-order.service.js'
import { tell, tellSeller } from './notification.service.js'
import { allPaid, getSellerOrder, movePart } from './order.service.js'
import { tellBuyer } from './payment.service.js'
import { findShop } from './seller.service.js'

const { trusted } = mongoose
const deadline = (now) => new Date(now.getTime() + QR_MINUTES * 60_000)
const missing = (what) => new ApiError(404, 'NOT_FOUND', `That ${what} was not found.`)

// Adds, changes or removes a shop's own QR. The shop always comes from the login, never from the request.
export async function saveQr(shop, { accountName, image }) {
  const old = shop.qr?.image
  if (!image && !old) throw new ApiError(422, 'VALIDATION', 'Check the highlighted fields.', { image: 'Choose a picture of your QR code.' })
  const saved = image && await StoredImage.create({ kind: 'qr', ...image })
  shop.qr = { accountName, image: saved ? saved._id : old }
  await shop.save()
  if (saved && old) await StoredImage.deleteOne({ _id: old })
  await tell(shop.user, 'Your payment QR was changed. If this was not you, change your password and contact us.', '/seller/qr')
  return shop
}

export async function removeQr(shop) {
  const old = shop.qr?.image
  if (!old) return shop
  shop.qr = undefined
  await shop.save()
  await StoredImage.deleteOne({ _id: old })
  await tell(shop.user, 'Your payment QR was removed. If this was not you, change your password and contact us.', '/seller/qr')
  return shop
}

// The shop's QR is meant to be shown to buyers, so it needs no login.
export async function getQrImage(id) {
  const image = await StoredImage.findOne({ _id: id, kind: 'qr' })
  if (!image) throw missing('picture')
  return image
}

// Only the buyer, the shop that was paid, and admins. Everyone else gets the same answer as for a picture that does not exist.
export async function getProofImage(user, id) {
  const proof = await PaymentProof.findById(id).lean()
  const allowed = proof && (user.role === 'admin'
    || (user.role === 'seller' && (await findShop(user._id))?._id.equals(proof.seller))
    || (user.role === 'customer' && await Order.exists({ _id: proof.order, customer: user._id })))
  const image = allowed && proof.image && await StoredImage.findById(proof.image)
  if (!image) throw missing('picture')
  return image
}

// who: { customer } for a signed-in customer, or { customer: null, 'address.phone' } for a guest.
export async function submitProof(who, { number, part: id, transactionId, image }, now = new Date()) {
  const order = await Order.findOne({ ...who, number }).lean()
  const part = order && await SubOrder.findOne({ _id: id, order: order._id }).lean()
  if (!part) throw missing('order')
  if (!part.qr) throw new ApiError(409, 'NOT_QR', 'This part of the order is not paid by QR.')
  if (part.qr.status === 'submitted') throw new ApiError(409, 'ALREADY_SENT', 'You already sent a transaction ID. The shop is checking it.')
  if (part.qr.status === 'confirmed') throw new ApiError(409, 'ALREADY_PAID', 'The shop already confirmed this payment.')
  if (part.status !== 'pending' || part.qr.expiresAt <= now) throw new ApiError(409, 'TOO_LATE', 'The time to pay for this order has run out. If you already paid, please contact the shop.')
  if (await PaymentProof.countDocuments({ subOrder: part._id }) >= QR_TRIES) throw new ApiError(429, 'TOO_MANY_REQUESTS', 'You sent too many transaction IDs for this order. Please contact us.')

  const shop = await Seller.findById(part.seller).select('qr').lean()
  try {
    await mongoose.connection.transaction(async (session) => {
      const _id = new mongoose.Types.ObjectId()
      const [picture] = image ? await StoredImage.create([{ kind: 'proof', ...image }], { session }) : []
      await PaymentProof.create([{ _id, transactionId, order: order._id, subOrder: part._id, seller: part.seller, amount: part.qr.amount, paidTo: shop?.qr?.accountName || '', image: picture?._id }], { session })
      const { modifiedCount } = await SubOrder.updateOne({ _id: part._id, status: 'pending', 'qr.status': trusted({ $in: QR_OPEN }), 'qr.expiresAt': trusted({ $gt: now }) },
        { $set: { 'qr.status': 'submitted', 'qr.proof': _id, 'qr.transactionId': transactionId, 'qr.hasImage': !!image, 'qr.note': '' } }, { session })
      if (!modifiedCount) throw new ApiError(409, 'CHANGED', 'This order was just changed. Reload and try again.')
      await Order.updateOne({ _id: order._id }, { $inc: { __v: 1 } }, { session }) // makes a cancellation at the same moment run again
    })
  } catch (error) {
    if (error.code !== 11000) throw error
    throw new ApiError(409, 'TRANSACTION_USED', 'This transaction ID was already used. Check it, or contact us.', { transactionId: 'This transaction ID was already used.' })
  }
  await tellSeller(part.seller, `The buyer says they paid for order ${number}. Check your account, then confirm or reject the payment.`, `/seller/orders/${number}`)
  return who.customer ? getMyOrder(who.customer, number) : publicOrder({ _id: order._id })
}

// The shop says whether the money arrived. This is the only place where a QR payment becomes paid.
// proof: the one the seller was looking at, so a newer one is never confirmed by accident. A rejection can still be corrected.
export async function decideProof(shop, number, { proof, status, note }, config, now = new Date()) {
  const found = await SubOrder.exists({ seller: shop._id, number })
  if (!found) throw missing('order')
  const from = status === 'confirmed' ? ['submitted', 'rejected'] : ['submitted']
  let order
  await mongoose.connection.transaction(async (session) => {
    const part = await SubOrder.findById(found._id).session(session)
    if (part.status !== 'pending' || !part.qr?.proof?.equals(proof) || !from.includes(part.qr.status)) throw new ApiError(409, 'CHANGED', 'This payment was just changed. Reload and try again.')
    await PaymentProof.updateOne({ _id: proof }, { status, note: status === 'rejected' ? note : '', decidedAt: now }, { session })
    Object.assign(part.qr, { status, note: status === 'rejected' ? note : '', ...(status === 'rejected' && { expiresAt: deadline(now) }) })
    await part.save({ session })
    order = await Order.findById(part.order).session(session)
    order.payment.status = allPaid(await SubOrder.find({ order: order._id }).select('status qr').session(session).lean(), order.payment) ? 'paid' : 'pending'
    order.increment()
    await order.save({ session })
  })
  await tellBuyer(order, status === 'confirmed' ? `${shop.shopName} confirmed your payment for order ${number}.`
    : `${shop.shopName} could not find your payment for order ${number}. Reason: ${note} Send the correct transaction ID within ${QR_MINUTES} minutes at ${config.clientUrl}${order.customer ? '/account/orders' : '/track'}, or these items are cancelled.`, config)
  return getSellerOrder(shop._id, number)
}

// Runs every minute. Cancels parts whose buyer sent no transaction ID in time. A payment the shop is still checking is never touched.
export async function tidyQr(config, now = new Date()) {
  const late = await SubOrder.find({ status: 'pending', 'qr.status': trusted({ $in: QR_OPEN }), 'qr.expiresAt': trusted({ $lte: now }) }).sort({ 'qr.expiresAt': 1 }).limit(50).lean()
  for (const part of late) {
    try {
      await movePart(part, 'cancelled', { reason: 'Not paid in time.', unpaidOnly: true })
      const order = await Order.findById(part.order).lean()
      if (order.coupon && order.status === 'cancelled') await Coupon.updateOne({ code: order.coupon, used: trusted({ $gt: 0 }) }, { $inc: { used: -1 } })
      await tellBuyer(order, `Items in order ${order.number} were cancelled because no payment was sent in time.`, config)
    } catch (error) { console.error(`QR payment for ${part.number}:`, error.message) }
  }
}
