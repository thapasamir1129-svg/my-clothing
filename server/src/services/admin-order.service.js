import mongoose from 'mongoose'
import { CANCELLABLE } from '../config/orders.js'
import { AuditLog } from '../models/AuditLog.js'
import { Order } from '../models/Order.js'
import { SubOrder } from '../models/SubOrder.js'
import { ApiError } from '../utils/ApiError.js'
import { tellSeller } from './notification.service.js'
import { movePart, orderPayment, partMethod, partPayment, partRef, tellCustomer } from './order.service.js'

const { trusted } = mongoose
const SHOP = { path: 'seller', select: 'shopName' }

const toAdminOrder = (order, parts) => ({
  number: order.number, createdAt: order.createdAt, status: order.status, guest: !order.customer, coupon: order.coupon || '', email: order.email, address: order.address,
  subtotal: order.subtotal, discount: order.discount, deliveryFee: order.deliveryFee, total: order.total,
  payment: { method: order.payment.method, status: orderPayment(order, parts), ref: order.payment.ref },
  parts: parts.map((p) => ({
    id: p._id, shop: p.seller?.shopName || 'Removed shop', status: p.status, canCancel: CANCELLABLE.includes(p.status), cancelReason: p.cancelReason || '',
    payment: partPayment(p, order.payment), method: partMethod(p, order.payment), delivery: p.deliveryShare || 0,
    qr: p.qr ? { amount: p.qr.amount, transactionId: p.qr.transactionId, proof: p.qr.hasImage ? p.qr.proof : null, note: p.qr.note } : null, history: p.history.map(({ status, at }) => ({ status, at })),
    items: p.items.map(({ product, name, sku, color, size, price, qty }) => ({ product, name, sku, color, size, price, qty })),
    subtotal: p.subtotal, discount: p.shopDiscount + p.platformDiscount, total: p.total, commission: p.commission, net: p.net,
  })),
})

export async function listOrders({ status, q, page, limit, numberOnly = false }) {
  const words = q && new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
  const filter = { ...(status && { status }), ...(words && { $or: numberOnly ? [{ number: words }] : [{ number: words }, { 'address.name': words }, { 'address.phone': words }, { email: words }] }) }
  const [orders, total] = await Promise.all([Order.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(), Order.countDocuments(filter)])
  const parts = await SubOrder.find({ order: trusted({ $in: orders.map((o) => o._id) }) }).sort({ _id: 1 }).populate(SHOP).lean()
  return { data: orders.map((o) => toAdminOrder(o, parts.filter((p) => p.order.equals(o._id)))), page, totalPages: Math.max(1, Math.ceil(total / limit)), total }
}

export async function getOrder(number) {
  const order = await Order.findOne({ number }).lean()
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'That order was not found.')
  return toAdminOrder(order, await SubOrder.find({ order: order._id }).sort({ _id: 1 }).populate(SHOP).lean())
}

// Cancels one shop's part. Once it has shipped, it has to come back as a return instead.
export async function cancelPart(adminId, number, id, reason, sendEmail) {
  const part = await SubOrder.findOne({ _id: id, number }).populate(SHOP).lean()
  if (!part) throw new ApiError(404, 'NOT_FOUND', 'That part of the order was not found.')
  if (!CANCELLABLE.includes(part.status)) throw new ApiError(409, 'WRONG_STEP', `This part is ${part.status}, so it cannot be cancelled.`)
  await movePart(part, 'cancelled', { reason, adminId })
  await Promise.all([tellCustomer(part, 'cancelled', part.seller?.shopName || 'The shop', reason, sendEmail), tellSeller(part.seller?._id, `Order ${number} was cancelled by the marketplace. ${reason}`, `/seller/orders/${number}`)])
  return getOrder(number)
}

// Paid online, then rejected or cancelled.
const DUE = { refundDue: true }
const toRefund = (p) => ({ id: p._id, number: p.number, shop: p.seller?.shopName || 'Removed shop', reason: p.cancelReason || (p.status === 'rejected' ? 'Rejected by the shop' : p.status === 'returned' ? 'Returned' : 'Cancelled'), customer: p.order.address.name, phone: p.order.address.phone, method: partMethod(p, p.order.payment), paymentRef: partRef(p, p.order.payment), sentBy: p.qr ? 'shop' : 'marketplace', confirmed: p.qr?.status !== 'submitted', amount: p.refundAmount ?? p.total, status: p.refundDue ? 'refund_due' : 'refunded', reference: p.refundRef || '', refundedAt: p.refundedAt || null })

export async function listRefunds({ page, limit }) {
  const filter = { $or: [DUE, { refundedAt: trusted({ $ne: null }) }] }
  const [found, total] = await Promise.all([SubOrder.find(filter).sort({ refundDue: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate([SHOP, 'order']).lean(), SubOrder.countDocuments(filter)])
  return { data: found.map(toRefund), page, totalPages: Math.max(1, Math.ceil(total / limit)), total }
}

// Records money that an admin has already sent back. It does not send any money itself.
export async function recordRefund(adminId, id, reference) {
  const part = await SubOrder.findOneAndUpdate({ _id: id, ...DUE }, { refundDue: false, refundRef: reference, refundedAt: new Date() }, { returnDocument: 'after' }).populate([SHOP, 'order']).lean()
  if (!part) throw new ApiError(409, 'NO_REFUND_DUE', 'No refund is due for this order, or it was already recorded.')
  await AuditLog.create({ admin: adminId, action: 'refund.recorded', target: part._id })
  return toRefund(part)
}
