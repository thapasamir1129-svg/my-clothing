import mongoose from 'mongoose'
import { ACTIVE, COMMISSION_RATE, ORDER_FLOW, PAYOUT_DELAY_DAYS, SELLER_STEPS, STOPPED } from '../config/orders.js'
import { Commission } from '../models/Commission.js'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { SubOrder } from '../models/SubOrder.js'
import { ApiError } from '../utils/ApiError.js'

const { trusted } = mongoose
const DAY = 24 * 60 * 60 * 1000

// Splits bought lines into one part per shop. Commission is taken after the shop's own discount.
// lines: [{ product (with its seller and category loaded), variant, qty }]. discounts: { [shopId]: { shop, platform } }.
export function splitBySeller(lines, discounts = {}) {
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
    const commissionRate = seller.commissionRate ?? COMMISSION_RATE
    const commission = Math.round(((subtotal - shopDiscount) * commissionRate) / 100)
    return { seller: seller._id, items, subtotal, shopDiscount, platformDiscount, total: subtotal - shopDiscount - platformDiscount, commissionRate, commission, net: subtotal - shopDiscount - commission }
  })
}

// The customer's one status for all parts. Rejected and cancelled parts no longer count, unless nothing else is left.
export function overallStatus(statuses) {
  const live = statuses.filter((s) => !STOPPED.includes(s))
  if (!live.length) return 'cancelled'
  if (new Set(live).size === 1) return live[0]
  if (live.includes('delivered')) return 'partly_delivered'
  if (live.includes('shipped')) return 'partly_shipped'
  return 'processing'
}

function paymentStatus(part, { method, status }) {
  if (STOPPED.includes(part.status)) return part.refundDue ? 'refund_due' : 'cancelled'
  if (method === 'cod') return part.status === 'delivered' ? 'paid' : 'pay_on_delivery'
  return status
}

// A seller's view. It never mentions the customer's other shops or the order's full total.
export function toSellerOrder(part) {
  const { order } = part
  return {
    number: part.number, createdAt: part.createdAt, status: part.status, history: part.history.map(({ status, at }) => ({ status, at })),
    steps: SELLER_STEPS[part.status] || [],
    items: part.items.map(({ product, name, sku, color, size, price, qty }) => ({ product, name, sku, color, size, price, qty })),
    subtotal: part.subtotal, discount: part.shopDiscount + part.platformDiscount, total: part.total, commission: part.commission, net: part.net,
    payment: { method: order.payment.method, status: paymentStatus(part, order.payment), ref: order.payment.ref },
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

// Moves a seller's part one step. Everything that follows from it happens in one transaction, or not at all.
export async function moveSellerOrder(seller, number, status, now = new Date()) {
  const part = await SubOrder.findOne({ seller, number }).lean()
  if (!part) throw new ApiError(404, 'NOT_FOUND', 'That order was not found.')
  if (!SELLER_STEPS[part.status]?.includes(status)) throw new ApiError(409, 'WRONG_STEP', `This order is ${part.status}, so it cannot become ${status}.`)

  await mongoose.connection.transaction(async (session) => {
    const order = await Order.findById(part.order).session(session)
    const { payment } = order
    if (status === 'accepted' && payment.method !== 'cod' && payment.status !== 'paid') throw new ApiError(409, 'NOT_PAID', 'Wait until this order is paid.')

    // Matching the old status means that of two clicks at once, only the first one counts.
    const refundDue = status === 'rejected' && payment.method !== 'cod' && payment.status === 'paid'
    const { modifiedCount } = await SubOrder.updateOne({ _id: part._id, status: part.status }, { $set: { status, refundDue }, $push: { history: { status, at: now } } }, { session })
    if (!modifiedCount) throw new ApiError(409, 'CHANGED', 'This order was just changed somewhere else. Reload and try again.')

    for (const { product, variant, qty } of part.items) {
      // Raising __v makes a product form that is being saved right now notice the new stock.
      if (status === 'rejected') await Product.updateOne({ _id: product, 'variants._id': variant }, { $inc: { 'variants.$.stock': qty, stock: qty, __v: 1 } }, { session })
      if (status === 'delivered') await Product.updateOne({ _id: product }, { $inc: { sold: qty } }, { session })
    }
    if (status === 'delivered') {
      await Commission.create([{ subOrder: part._id, seller, rate: part.commissionRate, amount: part.commission, net: part.net, availableAt: new Date(now.getTime() + PAYOUT_DELAY_DAYS * DAY) }], { session })
    }

    const statuses = (await SubOrder.find({ order: order._id }).select('status').session(session).lean()).map((p) => p.status)
    order.status = overallStatus(statuses)
    if (payment.method === 'cod' && order.status === ORDER_FLOW.at(-1)) payment.status = 'paid'
    order.increment() // always write, so two shops changing one order at once cannot miss each other
    await order.save({ session })
  })
  return getSellerOrder(seller, number)
}
