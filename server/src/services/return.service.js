import mongoose from 'mongoose'
import { AuditLog } from '../models/AuditLog.js'
import { Commission } from '../models/Commission.js'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { ReturnRequest } from '../models/ReturnRequest.js'
import { SubOrder } from '../models/SubOrder.js'
import { ApiError } from '../utils/ApiError.js'
import { canReturn, getMyOrder } from './customer-order.service.js'
import { tell, tellAdmins, tellSeller } from './notification.service.js'
import { overallStatus } from './order.service.js'

const SHOP = { path: 'seller', select: 'shopName' }
const STEPS = { requested: ['approved', 'rejected'], approved: ['completed', 'rejected'] }

const toView = (r) => ({ id: r.id, number: r.number, shop: r.seller?.shopName || 'Removed shop', type: r.type, reason: r.reason, amount: r.amount, status: r.status, note: r.note, reference: r.reference, createdAt: r.createdAt })

// Asks to send a delivered part back. The seller's money for it stays locked until this is settled.
export async function requestReturn(user, number, id, { type, reason }) {
  const order = await Order.exists({ customer: user._id, number })
  const part = order && await SubOrder.findOne({ _id: id, order: order._id }).lean()
  if (!part) throw new ApiError(404, 'NOT_FOUND', 'That order was not found.')
  if (!canReturn(part)) throw new ApiError(409, 'TOO_LATE', 'Only delivered items can be returned, within 7 days of delivery.')
  if (await ReturnRequest.exists({ subOrder: part._id, status: mongoose.trusted({ $ne: 'rejected' }) })) throw new ApiError(409, 'ALREADY_ASKED', 'You already asked about this order.')
  await mongoose.connection.transaction(async (session) => {
    const held = await Commission.updateOne({ subOrder: part._id, payout: null }, { state: 'held' }, { session })
    if (!held.matchedCount) throw new ApiError(409, 'TOO_LATE', 'This order can no longer be returned.')
    await ReturnRequest.create([{ subOrder: part._id, number, user: user._id, seller: part.seller, type, reason, amount: part.total }], { session })
  })
  await Promise.all([tellAdmins(`New ${type} request for ${number}.`, '/admin/refunds'), tellSeller(part.seller, `The customer asked for ${type === 'return' ? 'a return' : 'an exchange'} on order ${number}.`, `/seller/orders/${number}`)])
  return getMyOrder(user._id, number)
}

export const listMyReturns = async (user) => (await ReturnRequest.find({ user }).sort({ _id: -1 }).limit(100).populate(SHOP)).map(toView)

export async function listReturns({ page, limit }) {
  const [found, total] = await Promise.all([ReturnRequest.find().sort({ open: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate([SHOP, { path: 'user', select: 'name phone' }, { path: 'subOrder', select: 'qr' }]), ReturnRequest.countDocuments()])
  return { data: found.map((r) => ({ ...toView(r), customer: r.user?.name || '', phone: r.user?.phone || '', sentBy: r.subOrder?.qr ? 'shop' : 'marketplace' })), page, totalPages: Math.max(1, Math.ceil(total / limit)), total }
}

// Approve, then complete once the item is back. Completing a return records money the admin has already sent.
export async function settleReturn(adminId, id, { status, note = '', reference = '' }) {
  const request = await ReturnRequest.findById(id)
  if (!request) throw new ApiError(404, 'NOT_FOUND', 'That request was not found.')
  if (!STEPS[request.status]?.includes(status)) throw new ApiError(409, 'WRONG_STEP', `This request is ${request.status}, so it cannot become ${status}.`)
  const refund = status === 'completed' && request.type === 'return'
  if (refund && !reference) throw new ApiError(422, 'VALIDATION', 'Check the highlighted fields.', { reference: 'Enter the refund reference.' })

  await mongoose.connection.transaction(async (session) => {
    const { modifiedCount } = await ReturnRequest.updateOne({ _id: id, status: request.status }, { status, note, reference, open: status === 'approved' }, { session })
    if (!modifiedCount) throw new ApiError(409, 'CHANGED', 'This request was just changed. Reload and try again.')
    if (status !== 'approved') await Commission.updateOne({ subOrder: request.subOrder }, { state: refund ? 'reversed' : 'earned' }, { session })
    if (refund) {
      const now = new Date()
      const part = await SubOrder.findOneAndUpdate({ _id: request.subOrder, status: 'delivered' }, { $set: { status: 'returned', refundAmount: request.amount, refundRef: reference, refundedAt: now }, $push: { history: { status: 'returned', at: now } } }, { session, returnDocument: 'after' })
      if (!part) throw new ApiError(409, 'CHANGED', 'This order was just changed. Reload and try again.')
      await Product.bulkWrite(part.items.map(({ product, qty }) => ({ updateOne: { filter: { _id: product }, update: { $inc: { sold: -qty } } } })), { session })
      const order = await Order.findById(part.order).session(session)
      order.status = overallStatus((await SubOrder.find({ order: order._id }).select('status').session(session).lean()).map((p) => p.status))
      order.increment()
      await order.save({ session })
    }
    await AuditLog.create([{ admin: adminId, action: `return.${status}`, target: request._id }], { session })
  })
  const what = refund ? 'refunded' : status
  const direct = status === 'approved' && request.type === 'return' && await SubOrder.exists({ _id: request.subOrder, 'qr.status': 'confirmed' })
  await Promise.all([
    tell(request.user, `Your ${request.type} request for ${request.number} is ${what}.${note && ` ${note}`}`, '/account/returns'),
    tellSeller(request.seller, `The ${request.type} request on order ${request.number} is ${what}.${direct ? ` The buyer paid you directly, so send back Rs. ${(request.amount / 100).toFixed(2)} when the item arrives, then tell us the reference.` : ''}`, `/seller/orders/${request.number}`),
  ])
  return toView(await ReturnRequest.findById(id).populate(SHOP))
}
