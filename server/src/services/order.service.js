import mongoose from 'mongoose'
import { AuditLog } from '../models/AuditLog.js'
import { ACTIVE, COMMISSION_RATE, ORDER_FLOW, PAYOUT_DELAY_DAYS, QR_OPEN, SELLER_STEPS, STOPPED } from '../config/orders.js'
import { Commission } from '../models/Commission.js'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { SubOrder } from '../models/SubOrder.js'
import { ApiError } from '../utils/ApiError.js'
import { sendLater } from './email.service.js'
import { quietly, tell, tellSeller, tellWaiting } from './notification.service.js'

const { trusted } = mongoose
const DAY = 24 * 60 * 60 * 1000

// Splits bought lines into one part per shop. Commission is taken after the shop's own discount.
// lines: [{ product (with its seller and category loaded), variant, qty }]. discounts: { [shopId]: { shop, platform } }.
// normalRate is the marketplace's rate from the settings, used for shops without their own.
export function splitBySeller(lines, discounts = {}, normalRate = COMMISSION_RATE) {
  const parts = new Map()
  for (const { product, variant, qty } of lines) {
    const { seller } = product
    if (!parts.has(seller.id)) parts.set(seller.id, { seller, items: [] })
    const { sku, color, size } = product.variants.id(variant)
    parts.get(seller.id).items.push({ product: product._id, variant, name: product.name, sku, color, size, category: product.category.name, price: product.finalPrice, qty })
  }
  return [...parts.values()].map(({ seller, items }) => {
    const { shop: shopDiscount = 0, platform: platformDiscount = 0 } = discounts[seller.id] || {}
    const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0)
    const commissionRate = seller.commissionRate ?? normalRate
    const commission = Math.round(((subtotal - shopDiscount) * commissionRate) / 100)
    return { seller: seller._id, items, subtotal, shopDiscount, platformDiscount, total: subtotal - shopDiscount - platformDiscount, commissionRate, commission, net: subtotal - shopDiscount - commission }
  })
}

// The customer's one status for all parts. Rejected, cancelled and returned parts no longer count, unless nothing else is left.
export function overallStatus(statuses) {
  const live = statuses.filter((s) => !STOPPED.includes(s) && s !== 'returned')
  if (!live.length) return statuses.includes('returned') ? 'returned' : 'cancelled'
  if (new Set(live).size === 1) return live[0]
  if (live.includes('delivered')) return 'partly_delivered'
  if (live.includes('shipped')) return 'partly_shipped'
  return 'processing'
}

// In an order paid by QR, shops without a QR are still paid on delivery.
export const partMethod = (part, { method }) => (method === 'qr' && !part.qr ? 'cod' : method)
export const partRef = (part, { ref }) => part.qr?.transactionId || ref
const QR_LABEL = { waiting: 'pending', submitted: 'payment_pending_verification', confirmed: 'paid', rejected: 'payment_rejected' }

export function partPayment(part, payment) {
  if (STOPPED.includes(part.status)) return part.refundDue ? 'refund_due' : part.refundedAt ? 'refunded' : 'cancelled'
  if (part.status === 'returned') return 'refunded'
  if (part.qr) return QR_LABEL[part.qr.status]
  if (partMethod(part, payment) === 'cod') return part.status === 'delivered' ? 'paid' : 'pay_on_delivery'
  return payment.status
}

// For orders paid by QR: is every part that still counts paid?
const counts = (part) => !STOPPED.includes(part.status) && part.status !== 'returned'
export function allPaid(parts, payment) {
  const left = parts.filter(counts)
  return left.length > 0 && left.every((p) => partPayment(p, payment) === 'paid')
}

// One payment status for the whole order.
export function orderPayment({ status, payment }, parts) {
  if (parts.some((p) => p.refundDue)) return 'refund_due'
  if (status === 'returned') return 'refunded'
  if (status === 'cancelled') return parts.some((p) => p.refundedAt) ? 'refunded' : 'cancelled'
  if (payment.method === 'cod') return payment.status === 'paid' ? 'paid' : 'pay_on_delivery'
  if (payment.method === 'qr') {
    const left = parts.filter(counts).map((p) => partPayment(p, payment))
    return ['pending', 'payment_rejected', 'payment_pending_verification', 'pay_on_delivery'].find((s) => left.includes(s)) || 'paid' // what still has to happen comes first
  }
  return payment.status
}

// A seller's view. It never mentions the customer's other shops or the order's full total.
export function toSellerOrder(part) {
  const { order, qr } = part
  const open = part.status === 'pending'
  const steps = (SELLER_STEPS[part.status] || []).filter((s) => !qr || !open || (s === 'accepted' ? qr.status === 'confirmed' : qr.status !== 'submitted')) // the payment is settled first
  return {
    number: part.number, createdAt: part.createdAt, status: part.status, history: part.history.map(({ status, at }) => ({ status, at })),
    steps, cancelReason: part.cancelReason || '',
    items: part.items.map(({ product, name, sku, color, size, price, qty }) => ({ product, name, sku, color, size, price, qty })),
    subtotal: part.subtotal, discount: part.shopDiscount + part.platformDiscount, total: part.total, commission: part.commission, net: part.net,
    delivery: part.deliveryShare || 0, // collected by the shop itself, only in orders paid by QR
    payment: { method: partMethod(part, order.payment), status: partPayment(part, order.payment), ref: partRef(part, order.payment) },
    qr: qr ? { amount: qr.amount, proof: qr.proof, transactionId: qr.transactionId, hasImage: qr.hasImage, note: qr.note, canConfirm: open && ['submitted', 'rejected'].includes(qr.status), canReject: open && qr.status === 'submitted' } : null,
    address: order.address, email: order.email,
  }
}

export async function listSellerOrders(seller, { show, page, limit }) {
  const filter = { seller, ...(show === 'active' && { status: trusted({ $in: ACTIVE }) }), ...(show === 'history' && { status: trusted({ $nin: ACTIVE }) }) }
  const [parts, total] = await Promise.all([
    SubOrder.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate('order').lean(),
    SubOrder.countDocuments(filter),
  ])
  return { data: parts.map(toSellerOrder), page, totalPages: Math.max(1, Math.ceil(total / limit)), total }
}

export async function getSellerOrder(seller, number) {
  const part = await SubOrder.findOne({ seller, number }).populate('order').lean()
  if (!part) throw new ApiError(404, 'NOT_FOUND', 'That order was not found.')
  return toSellerOrder(part)
}

// Moves a seller's part one step.
export async function moveSellerOrder(shop, number, status, { sendEmail }) {
  const seller = shop._id
  const part = await SubOrder.findOne({ seller, number }).lean()
  if (!part) throw new ApiError(404, 'NOT_FOUND', 'That order was not found.')
  if (!SELLER_STEPS[part.status]?.includes(status)) throw new ApiError(409, 'WRONG_STEP', `This order is ${part.status}, so it cannot become ${status}.`)
  if (status === 'rejected' && part.qr?.status === 'submitted') throw new ApiError(409, 'CHECK_PAYMENT', 'Confirm or reject the payment first.')
  await movePart(part, status)
  await tellCustomer(part, status, shop.shopName, '', sendEmail)
  return getSellerOrder(seller, number)
}

// Tells the buyer about a change made by the shop or an admin. Guests have no notifications, so they get an email.
export const tellCustomer = (part, status, shopName, reason, sendEmail) => quietly(async () => {
  const { customer, email, address } = await Order.findById(part.order).select('customer email address').lean()
  const text = `${shopName}'s part of order ${part.number} is ${status}.${reason && ` Reason: ${reason}`}`
  if (customer) await tell(customer, text, `/account/orders/${part.number}`)
  else sendLater(sendEmail, { to: email, subject: `Your order ${part.number}`, text: `Hello ${address.name},\n\n${text}\n\nMY CLOTHING` })
})

// Changes one part's status. Everything that follows from it happens in one transaction, or not at all.
// The caller has already checked that this person may make this change. adminId and reason are for admins.
export async function movePart(part, status, { now = new Date(), reason = '', adminId = null, unpaidOnly = false } = {}) {
  const stops = STOPPED.includes(status)
  let sendBack = 0 // paisa the shop received directly and now owes the buyer
  await mongoose.connection.transaction(async (session) => {
    const order = await Order.findById(part.order).session(session)
    const { payment } = order
    const online = !['cod', 'qr'].includes(payment.method)
    const { qr } = await SubOrder.findById(part._id).select('qr').session(session).lean() // read again: the shop may have just confirmed it
    if (unpaidOnly && (qr ? !QR_OPEN.includes(qr.status) : payment.status === 'paid')) throw new ApiError(409, 'CHANGED', 'This order was just paid.')
    if (status === 'accepted' && (qr ? qr.status !== 'confirmed' : online && payment.status !== 'paid')) throw new ApiError(409, 'NOT_PAID', qr ? 'Confirm the payment first.' : 'Wait until this order is paid.')
    if (stops && !adminId && qr?.status === 'submitted') throw new ApiError(409, 'CHECK_PAYMENT', 'The shop is still checking the payment for this order.')

    // Matching the old status means that of two clicks at once, only the first one counts.
    const refundDue = stops && (qr ? !QR_OPEN.includes(qr.status) : online && payment.status === 'paid')
    const { modifiedCount } = await SubOrder.updateOne({ _id: part._id, status: part.status }, { $set: { status, refundDue, cancelReason: reason }, $push: { history: { status, at: now } } }, { session })
    if (!modifiedCount) throw new ApiError(409, 'CHANGED', 'This order was just changed somewhere else. Reload and try again.')

    for (const { product, variant, qty } of part.items) {
      // Raising __v makes a product form that is being saved right now notice the new stock.
      if (stops) await Product.updateOne({ _id: product, 'variants._id': variant }, { $inc: { 'variants.$.stock': qty, stock: qty, __v: 1 } }, { session })
      if (status === 'delivered') await Product.updateOne({ _id: product }, { $inc: { sold: qty } }, { session })
    }
    if (status === 'delivered') {
      await Commission.create([{ subOrder: part._id, seller: part.seller, rate: part.commissionRate, amount: part.commission, net: part.net - (qr?.amount || 0), direct: qr?.amount || 0, availableAt: new Date(now.getTime() + PAYOUT_DELAY_DAYS * DAY) }], { session })
    }

    const parts = await SubOrder.find({ order: order._id }).select('status qr').session(session).lean()
    order.status = overallStatus(parts.map((p) => p.status))
    sendBack = refundDue && qr ? qr.amount : 0
    if (refundDue) await SubOrder.updateOne({ _id: part._id }, { refundAmount: qr ? qr.amount : part.total + (order.status === 'cancelled' ? order.deliveryFee : 0) }, { session })
    if (adminId) await AuditLog.create([{ admin: adminId, action: `order.${status}`, target: part._id }], { session })
    if (payment.method === 'cod' && order.status === ORDER_FLOW.at(-1)) payment.status = 'paid'
    if (payment.method === 'qr') payment.status = allPaid(parts, payment) ? 'paid' : 'pending'
    order.increment() // always write, so two shops changing one order at once cannot miss each other
    await order.save({ session })
  })
  if (sendBack) await tellSeller(part.seller, `Order ${part.number} was stopped. If you received the buyer's payment, send back Rs. ${(sendBack / 100).toFixed(2)}, then tell us the reference.`, `/seller/orders/${part.number}`)
  if (stops) await tellWaiting(part.items.map((i) => i.product))
}
