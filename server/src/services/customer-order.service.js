import mongoose from 'mongoose'
import { CUSTOMER_CANCELLABLE, QR_OPEN, RETURN_DAYS } from '../config/orders.js'
import { Order } from '../models/Order.js'
import { ReturnRequest } from '../models/ReturnRequest.js'
import { SubOrder } from '../models/SubOrder.js'
import { ApiError } from '../utils/ApiError.js'
import { tellSeller } from './notification.service.js'
import { movePart, orderPayment, partMethod, partPayment } from './order.service.js'

const { trusted } = mongoose
const SHOP = { path: 'seller', select: 'shopName slug qr' }
const missing = () => new ApiError(404, 'NOT_FOUND', 'That order was not found.')

export const deliveredAt = (part) => part.history.findLast((h) => h.status === 'delivered')?.at
export const canReturn = (part, now = new Date()) => part.status === 'delivered' && now - deliveredAt(part) < RETURN_DAYS * 24 * 60 * 60 * 1000

const canCancel = (part) => CUSTOMER_CANCELLABLE.includes(part.status) && part.qr?.status !== 'submitted'

// Paying a shop's own QR. The QR itself is shown only while there is something to pay.
function toQr({ status, qr, seller }, now = new Date()) {
  const canSubmit = status === 'pending' && QR_OPEN.includes(qr.status) && qr.expiresAt > now
  return {
    amount: qr.amount, status: qr.status, note: qr.note, transactionId: qr.transactionId, proof: qr.hasImage ? qr.proof : null, canSubmit, expiresAt: qr.expiresAt,
    image: (canSubmit && seller?.qr?.image) || null, accountName: (canSubmit && seller?.qr?.accountName) || '',
  }
}

// Online orders can be paid until their time runs out.
export const canPay = ({ status, payment }, now = new Date()) => !['cod', 'qr'].includes(payment.method) && payment.status === 'pending' && status !== 'cancelled' && payment.expiresAt > now

// What the buyer sees. Commission is between the shop and the marketplace, so it is left out.
export const toCustomerOrder = (order, parts, requests = []) => ({
  number: order.number, createdAt: order.createdAt, status: order.status, email: order.email, address: order.address, coupon: order.coupon || '',
  subtotal: order.subtotal, discount: order.discount, deliveryFee: order.deliveryFee, total: order.total,
  payment: { method: order.payment.method, status: orderPayment(order, parts), ref: order.payment.ref, canPay: canPay(order), expiresAt: order.payment.expiresAt || null },
  parts: parts.map((p) => {
    const request = requests.find((r) => r.subOrder.equals(p._id)) // the newest one
    return {
      id: p._id, shop: p.seller?.shopName || 'Removed shop', shopSlug: p.seller?.slug || '', status: p.status, cancelReason: p.cancelReason || '',
      canCancel: canCancel(p), canReturn: canReturn(p) && (!request || request.status === 'rejected'),
      request: request ? { type: request.type, status: request.status, note: request.note } : null,
      payment: partPayment(p, order.payment), method: partMethod(p, order.payment), due: p.total + (p.deliveryShare || 0), qr: p.qr ? toQr(p) : null, history: p.history.map(({ status, at }) => ({ status, at })),
      items: p.items.map(({ product, name, sku, color, size, price, qty }) => ({ product, name, sku, color, size, price, qty })),
      subtotal: p.subtotal, discount: p.shopDiscount + p.platformDiscount, total: p.total,
    }
  }),
})

async function view(orders) {
  const parts = await SubOrder.find({ order: trusted({ $in: orders.map((o) => o._id) }) }).sort({ _id: 1 }).populate(SHOP).lean()
  const requests = await ReturnRequest.find({ subOrder: trusted({ $in: parts.map((p) => p._id) }) }).sort({ _id: -1 }).lean()
  return orders.map((o) => toCustomerOrder(o, parts.filter((p) => p.order.equals(o._id)), requests))
}

export async function listMyOrders(customer, { page, limit }) {
  const [orders, total] = await Promise.all([Order.find({ customer }).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(), Order.countDocuments({ customer })])
  return { data: await view(orders), page, totalPages: Math.max(1, Math.ceil(total / limit)), total }
}

export async function getMyOrder(customer, number) {
  const order = await Order.findOne({ customer, number }).lean()
  if (!order) throw missing()
  return (await view([order]))[0]
}

// For guests: the order number and the mobile number on it. Name, address and email stay hidden.
export async function trackOrder({ number, phone }) {
  const order = await publicOrder({ number, 'address.phone': phone })
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'No order matches that number and mobile number. Check both and try again.')
  return order
}

// An order for someone who is not signed in, or null.
export async function publicOrder(filter) {
  const order = await Order.findOne(filter).lean()
  if (!order) return null
  const { email, address, ...rest } = (await view([order]))[0]
  // Someone who only knows the number and phone does not see the payment details, and cannot pay for a customer's account.
  const hide = (qr) => qr && { ...qr, transactionId: '', proof: null, canSubmit: qr.canSubmit && !order.customer }
  return { ...rest, parts: rest.parts.map((p) => ({ ...p, canCancel: false, canReturn: false, qr: hide(p.qr) })) }
}

export async function cancelMyPart(customer, number, id) {
  const order = await Order.exists({ customer, number })
  const part = order && await SubOrder.findOne({ _id: id, order: order._id }).lean()
  if (!part) throw missing()
  if (!CUSTOMER_CANCELLABLE.includes(part.status)) throw new ApiError(409, 'WRONG_STEP', 'The shop has already started on this, so it cannot be cancelled.')
  if (!canCancel(part)) throw new ApiError(409, 'CHECK_PAYMENT', 'The shop is still checking your payment. You can cancel once it has answered.')
  await movePart(part, 'cancelled', { reason: 'Cancelled by the customer' })
  await tellSeller(part.seller, `The customer cancelled order ${number}.`, `/seller/orders/${number}`)
  return getMyOrder(customer, number)
}
