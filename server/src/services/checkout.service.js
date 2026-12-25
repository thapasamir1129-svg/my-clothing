import mongoose from 'mongoose'
import { MIN_ONLINE, PAY_MINUTES } from '../config/orders.js'
import { Cart } from '../models/Cart.js'
import { nextOrderNumber } from '../models/Counter.js'
import { Coupon } from '../models/Coupon.js'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { SubOrder } from '../models/SubOrder.js'
import { ApiError } from '../utils/ApiError.js'
import { toCustomerOrder } from './customer-order.service.js'
import { quietly, tell, tellAdmins, tellSeller } from './notification.service.js'
import { splitBySeller } from './order.service.js'
import { priceOrder } from './pricing.service.js'
import { PARTS } from './product.service.js'
import { getSettings } from './site.service.js'

const { trusted } = mongoose
const canBuy = (p) => p && !p.hidden && p.seller?.status === 'approved' && !p.seller.suspended

// Reads the products again and works out the totals. Nothing about price or stock comes from the browser.
async function prepare({ items, code = '', district }, session = null) {
  const settings = await getSettings()
  const products = await Product.find({ _id: trusted({ $in: items.map((i) => i.product) }) }).populate(PARTS).session(session)
  const coupon = code ? await Coupon.findOne({ code }).session(session) : null
  const lines = [], problems = []
  for (const { product: id, variant: variantId, qty } of items) {
    const product = products.find((p) => p.id === id)
    const variant = canBuy(product) && product.variants.id(variantId)
    if (!variant) problems.push({ variant: variantId, message: `${product?.name || 'An item in your bag'} is no longer available.` })
    else if (variant.stock < qty) problems.push({ variant: variantId, message: variant.stock ? `Only ${variant.stock} of ${product.name} (${variant.color}, ${variant.size}) left.` : `${product.name} (${variant.color}, ${variant.size}) is sold out.` })
    if (variant) lines.push({ product, variant: variantId, qty })
  }
  return { lines, problems, settings, coupon, ...priceOrder({ lines, coupon, couponCode: code, settings, district }) }
}

export async function getQuote(request) {
  const { subtotal, discount, deliveryFee, total, couponError, problems } = await prepare(request)
  return { subtotal, discount, deliveryFee, total, coupon: request.code && !couponError ? request.code : '', couponError, problems }
}

// Places an order. Taking the stock, using the coupon and saving the order happen together, or not at all.
// key: made once by the checkout page, so a double click or a repeated request cannot order twice.
export async function placeOrder(customer, { key, items, code, address, email, method, expectedTotal }, { sendEmail, clientUrl, providers = {} }) {
  const online = method !== 'cod'
  if (online && !providers[method]) throw new ApiError(422, 'VALIDATION', 'This payment method is not available yet.', { method: 'This payment method is not available yet.' })
  const number = await nextOrderNumber()
  const _id = new mongoose.Types.ObjectId()
  const save = () => mongoose.connection.transaction(async (session) => {
    if (await Order.exists({ checkoutKey: key }).session(session)) return
    const found = await prepare({ items, code, district: address.district }, session)
    if (found.problems.length) throw new ApiError(409, 'OUT_OF_STOCK', found.problems.map((p) => p.message).join(' '))
    if (found.couponError) throw new ApiError(409, 'COUPON', found.couponError)
    if (found.total !== expectedTotal) throw new ApiError(409, 'PRICE_CHANGED', 'A price or fee has just changed. Check the new total, then order again.')

    if (online && found.total < MIN_ONLINE) throw new ApiError(422, 'VALIDATION', 'This total is too small to pay online. Choose Cash on Delivery.', { method: 'Choose Cash on Delivery.' })

    // The stock is checked again in the same step that lowers it. Raising __v makes a product form being saved right now notice.
    const taken = await Product.bulkWrite(items.map(({ product, variant, qty }) => ({ updateOne: {
      filter: { _id: product, variants: trusted({ $elemMatch: { _id: new mongoose.Types.ObjectId(variant), stock: { $gte: qty } } }) },
      update: { $inc: { 'variants.$.stock': -qty, stock: -qty, __v: 1 } },
    } })), { session })
    if (taken.modifiedCount !== items.length) throw new ApiError(409, 'OUT_OF_STOCK', 'Some items were just sold. Check your bag and try again.')
    if (found.discount) await Coupon.updateOne({ _id: found.coupon._id }, { $inc: { used: 1 } }, { session })

    const { subtotal, discount, deliveryFee, total } = found
    await Order.create([{ _id, number, checkoutKey: key, customer, email, address, coupon: found.discount ? code : '', subtotal, discount, deliveryFee, total, payment: { method, expiresAt: online ? new Date(Date.now() + PAY_MINUTES * 60_000) : null } }], { session })
    const parts = splitBySeller(found.lines, found.discounts, found.settings.commissionRate)
    await SubOrder.create(parts.map((p) => ({ ...p, order: _id, number, history: [{ status: 'pending', at: new Date() }] })), { session, ordered: true })
    if (customer) await Cart.updateOne({ user: customer }, { $pull: { items: { variant: { $in: items.map((i) => i.variant) } } }, $inc: { __v: 1 } }, { session })
  })
  try {
    await save()
  } catch (error) {
    if (!(error.code === 11000 && error.keyPattern?.checkoutKey)) throw error // the same request, twice at once
  }

  const order = await Order.findOne({ checkoutKey: key }).lean()
  if (String(order.customer) !== String(customer) || order.email !== email || order.address.phone !== address.phone) throw new ApiError(409, 'KEY_USED', 'Reload the checkout page and try again.')
  const parts = await SubOrder.find({ order: order._id }).sort({ _id: 1 }).populate('seller', 'shopName slug').lean()
  const view = toCustomerOrder(order, parts)
  if (order._id.equals(_id)) {
    const rupees = (paisa) => `Rs. ${(paisa / 100).toLocaleString('en-IN')}`
    await Promise.all([
      // Shops hear about an online order when it is paid.
      tell(customer, online ? `Order ${number} is waiting for your payment.` : `Order ${number} is placed.`, `/account/orders/${number}`), !online && tellAdmins(`New order ${number}.`, '/admin/orders'),
      ...(online ? [] : parts).map((p) => tellSeller(p.seller._id, `New order ${number}.`, `/seller/orders/${number}`)),
      quietly(() => sendEmail({
        to: email, subject: `Your order ${number}`,
        text: `Hello ${address.name},\n\nThank you. We have your order ${number}.${online ? ` Please pay within ${PAY_MINUTES} minutes, or it will be cancelled.` : ''}\n\n${parts.flatMap((p) => p.items.map((i) => `${i.qty} x ${i.name} (${i.color}, ${i.size}) ${rupees(i.price * i.qty)}`)).join('\n')}\n\nDelivery ${rupees(order.deliveryFee)}\nTotal ${rupees(order.total)}\n\nTrack it at ${clientUrl}/track with this number and your mobile number.\n\nMY CLOTHING`,
      })),
    ])
  }
  return view
}
