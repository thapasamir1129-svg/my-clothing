import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import { STOPPED } from '../config/orders.js'
import { AuditLog } from '../models/AuditLog.js'
import { Coupon } from '../models/Coupon.js'
import { Order } from '../models/Order.js'
import { Payment } from '../models/Payment.js'
import { SubOrder } from '../models/SubOrder.js'
import { ApiError } from '../utils/ApiError.js'
import { canPay, publicOrder } from './customer-order.service.js'
import { sendLater } from './email.service.js'
import { tell, tellAdmins, tellSeller } from './notification.service.js'
import { movePart } from './order.service.js'

const { trusted } = mongoose
const MINUTE = 60 * 1000, DAY = 24 * 60 * MINUTE
const MAX_TRIES = 10 // for one order
const isLive = (part) => !STOPPED.includes(part.status)

// who: { customer } for a signed-in customer, or { 'address.phone' } for a guest, the same proof as for tracking.
export async function startPayment(who, { number, method }, config) {
  const order = await Order.findOne({ ...who, number }).lean()
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'That order was not found.')
  const name = method || order.payment.method
  const provider = config.providers?.[name]
  if (['cod', 'qr'].includes(order.payment.method) || !provider) throw new ApiError(409, 'NOT_ONLINE', 'This order cannot be paid online.')
  if (order.payment.status === 'paid') throw new ApiError(409, 'ALREADY_PAID', 'This order is already paid.')
  if (!canPay(order)) throw new ApiError(409, 'TOO_LATE', 'The time to pay for this order has run out. Please order again.')

  // Look at earlier tries first, so nobody pays twice.
  const tries = await Payment.find({ order: order._id })
  for (const old of tries.filter((p) => p.status === 'started')) {
    const result = await settle(old, config)
    if (result === 'paid') throw new ApiError(409, 'ALREADY_PAID', 'This order is already paid.')
    if (result === 'pending') throw new ApiError(409, 'PAYMENT_PENDING', 'Your last payment is still being checked. Please wait a few minutes.')
  }
  if (tries.length >= MAX_TRIES) throw new ApiError(429, 'TOO_MANY_REQUESTS', 'You tried to pay for this order too many times. Please contact us.')

  const parts = (await SubOrder.find({ order: order._id }).select('status total').lean()).filter(isLive)
  const amount = parts.reduce((sum, p) => sum + p.total, order.deliveryFee)
  const payment = await Payment.create({ key: randomUUID(), order: order._id, number, parts: parts.map((p) => p._id), provider: name, amount })
  try {
    const { providerId, url, fields = null } = await provider.start({
      key: payment.key, amount, number, returnUrl: `${config.clientUrl}/payment/${payment.key}`, siteUrl: config.clientUrl,
      customer: { name: order.address.name, email: order.email, phone: order.address.phone },
    })
    await Payment.updateOne({ _id: payment._id }, { providerId })
    return { url, fields }
  } catch (error) {
    await Payment.updateOne({ _id: payment._id }, { status: 'failed' })
    throw error
  }
}

// Called when the browser comes back. What the browser says is never proof: the provider is asked.
export async function checkPayment(key, config) {
  const payment = await Payment.findOne({ key })
  if (!payment) throw new ApiError(404, 'NOT_FOUND', 'That payment was not found.')
  const result = await settle(payment, config)
  return { result, order: await publicOrder({ _id: payment.order }) }
}

// Asks the provider about one try and saves the answer. Safe to call any number of times, also at the same moment.
export async function settle(payment, config) {
  if (payment.status === 'failed') return 'failed'
  if (payment.status !== 'started') return 'paid'
  const provider = config.providers?.[payment.provider]
  if (!provider) throw new ApiError(502, 'PAYMENT_DOWN', 'This payment cannot be checked right now.')
  await Payment.updateOne({ _id: payment._id }, { checkedAt: new Date() })
  const { result, received, transactionId } = await provider.check(payment)
  if (result === 'failed') await Payment.updateOne({ _id: payment._id, status: 'started' }, { status: 'failed' })
  if (result === 'paid') await savePaid(payment, { received, transactionId }, config)
  return result
}

async function savePaid(payment, { received, transactionId }, config) {
  let order, outcome, sellers
  await mongoose.connection.transaction(async (session) => {
    outcome = null // a transaction can run more than once
    const wrong = received !== payment.amount
    const { modifiedCount } = await Payment.updateOne({ _id: payment._id, status: 'started' }, { status: wrong ? 'attention' : 'paid', reason: wrong ? 'amount' : '', received, transactionId }, { session })
    if (!modifiedCount) return // someone else saved it first
    order = await Order.findById(payment.order).session(session)
    if (wrong || order.payment.status === 'paid') {
      if (!wrong) await Payment.updateOne({ _id: payment._id }, { status: 'attention', reason: 'duplicate' }, { session })
      outcome = 'attention'
      return
    }
    Object.assign(order.payment, { method: payment.provider, status: 'paid', ref: transactionId || payment.key })
    order.increment() // makes a cancellation at the same moment run again, and see that the order is paid
    await order.save({ session })
    // Parts that stopped after the payment was started were paid for, so their money goes back.
    const parts = await SubOrder.find({ order: order._id }).sort({ _id: 1 }).session(session).lean()
    const owed = parts.filter((p) => !isLive(p) && payment.parts.some((id) => id.equals(p._id)))
    for (const [i, p] of owed.entries()) {
      const last = i === owed.length - 1 && !parts.some(isLive)
      await SubOrder.updateOne({ _id: p._id }, { refundDue: true, refundAmount: p.total + (last ? order.deliveryFee : 0) }, { session })
    }
    sellers = parts.filter(isLive).map((p) => p.seller)
    outcome = sellers.length ? 'paid' : 'late'
  })
  if (!outcome) return
  if (outcome === 'attention') return tellAdmins(`A payment for ${payment.number} must be sent back.`, '/admin/refunds')
  const text = outcome === 'late' ? `Your payment for ${payment.number} arrived after the order was cancelled. We will send it back.` : `Your payment for ${payment.number} was received.`
  await Promise.all([
    tellBuyer(order, text, config),
    tellAdmins(outcome === 'late' ? `A late payment for ${payment.number} must be sent back.` : `New order ${payment.number}.`, outcome === 'late' ? '/admin/refunds' : '/admin/orders'),
    ...sellers.map((seller) => tellSeller(seller, `New order ${payment.number}.`, `/seller/orders/${payment.number}`)),
  ])
}

export const tellBuyer = (order, text, { sendEmail }) => {
  sendLater(sendEmail, { to: order.email, subject: `Your order ${order.number}`, text: `Hello ${order.address.name},\n\n${text}\n\nMY CLOTHING` })
  return tell(order.customer, text, '/account/orders')
}

// Cancels an order that was not paid in time, and puts its stock and its coupon back.
async function release(order, config) {
  const reason = 'Not paid in time.'
  const parts = await SubOrder.find({ order: order._id, status: 'pending' }).lean() // empty if the customer already cancelled everything
  for (const part of parts) await movePart(part, 'cancelled', { reason, unpaidOnly: true })
  const { modifiedCount } = await Order.updateOne({ _id: order._id, 'payment.status': 'pending' }, { 'payment.status': 'failed' })
  if (!modifiedCount) return
  if (order.coupon) await Coupon.updateOne({ code: order.coupon, used: trusted({ $gt: 0 }) }, { $inc: { used: -1 } })
  if (parts.length) await tellBuyer(order, `Order ${order.number} was cancelled because it was not paid in time.`, config)
}

// Runs every minute. Finds payments whose browser never came back, and frees the stock of orders nobody paid for.
export async function tidyPayments(config, now = new Date()) {
  const carefully = async (what, work) => { try { return await work() } catch (error) { console.error(`${what}:`, error.message); return 'pending' } }
  const open = await Payment.find({ status: 'started', $or: [{ checkedAt: null }, { checkedAt: trusted({ $lt: new Date(now - 2 * MINUTE) }) }] }).sort({ checkedAt: 1 }).limit(50)
  for (const payment of open) {
    const result = await carefully(`Payment for ${payment.number}`, () => settle(payment, config))
    // A try that was never paid is closed after a day, and one without a clear answer after a week.
    if (['open', 'pending'].includes(result) && now - payment.createdAt > (result === 'open' ? DAY : 7 * DAY)) await Payment.updateOne({ _id: payment._id, status: 'started' }, { status: 'failed' })
  }
  const late = await Order.find({ 'payment.status': 'pending', 'payment.expiresAt': trusted({ $lte: now }) }).sort({ 'payment.expiresAt': 1 }).limit(50).lean()
  for (const order of late) {
    await carefully(`Order ${order.number}`, async () => {
      const results = []
      for (const payment of await Payment.find({ order: order._id, status: 'started' })) results.push(await carefully(`Payment for ${order.number}`, () => settle(payment, config)))
      // Money may still be on its way, or the provider is not answering. Keep the stock for up to a day.
      if (results.includes('pending') && now - order.createdAt < DAY) return
      await release(order, config)
    })
  }
}

// Payments that belong to no unpaid order: paid twice, or the wrong amount.
const toAttention = (p) => ({ id: p.id, number: p.number, method: p.provider, reason: p.reason, amount: p.received ?? p.amount, paymentRef: p.transactionId || p.key, status: p.status === 'refunded' ? 'refunded' : 'refund_due', reference: p.refundRef, createdAt: p.createdAt })
export const listAttention = async () => (await Payment.find({ reason: trusted({ $ne: '' }) }).sort({ status: 1, _id: -1 }).limit(100)).map(toAttention)
export async function recordPaymentRefund(adminId, id, reference) {
  const payment = await Payment.findOneAndUpdate({ _id: id, status: 'attention' }, { status: 'refunded', refundRef: reference }, { returnDocument: 'after' })
  if (!payment) throw new ApiError(409, 'NO_REFUND_DUE', 'No refund is due for this payment, or it was already recorded.')
  await AuditLog.create({ admin: adminId, action: 'payment.refunded', target: payment._id })
  return toAttention(payment)
}
