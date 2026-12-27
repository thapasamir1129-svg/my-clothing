import mongoose from 'mongoose'
import { MIN_ONLINE, PAY_MINUTES, QR_MINUTES } from '../config/orders.js'
import { Cart } from '../models/Cart.js'
import { nextOrderNumber } from '../models/Counter.js'
import { Coupon } from '../models/Coupon.js'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { SubOrder } from '../models/SubOrder.js'
import { ApiError } from '../utils/ApiError.js'
import { toCustomerOrder } from './customer-order.service.js'
import { sendLater } from './email.service.js'
import { tell, tellAdmins, tellSeller } from './notification.service.js'
import { splitBySeller } from './order.service.js'
import { priceOrder, splitFee } from './pricing.service.js'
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

// What each shop is paid when the buyer uses the shops' own QR codes. Together this is always the order's total.
function shopParts({ lines, discounts, settings, deliveryFee }, qrEnabled) {
  const parts = splitBySeller(lines, discounts, settings.commissionRate)
  const shares = splitFee(deliveryFee, parts.length)
  return parts.map((part, i) => {
    const shop = lines.find((l) => l.product.seller._id.equals(part.seller)).product.seller
    const amount = part.total + shares[i]
    return { part, shop, amount, share: shares[i], takesQr: !!qrEnabled && !!shop.qr?.image && amount > 0 }
  })
}

export async function getQuote(request, { qrEnabled } = {}) {
  const found = await prepare(request)
  const { subtotal, discount, deliveryFee, total, couponError, problems } = found
  const shops = shopParts(found, qrEnabled).map(({ shop, amount, takesQr }) => ({ id: shop.id, name: shop.shopName, amount, qr: takesQr }))
  return { subtotal, discount, deliveryFee, total, coupon: request.code && !couponError ? request.code : '', couponError, problems, shops }
}

// Places an order. Taking the stock, using the coupon and saving the order happen together, or not at all.
// key: made once by the checkout page, so a double click or a repeated request cannot order twice.
export async function placeOrder(customer, { key, items, code, address, email, method, expectedTotal, qrShops }, { sendEmail, clientUrl, providers = {}, qrEnabled }) {
  const byQr = method === 'qr', online = !byQr && method !== 'cod'
  if (byQr ? !qrEnabled : online && !providers[method]) throw new ApiError(422, 'VALIDATION', 'This payment method is not available yet.', { method: 'This payment method is not available yet.' })
  const number = await nextOrderNumber()
  const _id = new mongoose.Types.ObjectId()
  const save = () => mongoose.connection.transaction(async (session) => {
    if (await Order.exists({ checkoutKey: key }).session(session)) return
    const found = await prepare({ items, code, district: address.district }, session)
    if (found.problems.length) throw new ApiError(409, 'OUT_OF_STOCK', found.problems.map((p) => p.message).join(' '))
    if (found.couponError) throw new ApiError(409, 'COUPON', found.couponError)
    if (found.total !== expectedTotal) throw new ApiError(409, 'PRICE_CHANGED', 'A price or fee has just changed. Check the new total, then order again.')

    if (online && found.total < MIN_ONLINE) throw new ApiError(422, 'VALIDATION', 'This total is too small to pay online. Choose Cash on Delivery.', { method: 'Choose Cash on Delivery.' })

    const parts = shopParts(found, qrEnabled)
    if (byQr) {
      const now = parts.filter((p) => p.takesQr).map((p) => p.shop.id)
      if (!now.length) throw new ApiError(422, 'VALIDATION', 'The shops in your bag do not take QR payments. Choose another method.', { method: 'Choose another method.' })
      if ([...now].sort().join() !== [...new Set(qrShops)].sort().join()) throw new ApiError(409, 'QR_CHANGED', 'A shop has just changed how it can be paid. Check the payment details, then order again.')
    }

    // The stock is checked again in the same step that lowers it. Raising __v makes a product form being saved right now notice.
    const taken = await Product.bulkWrite(items.map(({ product, variant, qty }) => ({ updateOne: {
      filter: { _id: product, variants: trusted({ $elemMatch: { _id: new mongoose.Types.ObjectId(variant), stock: { $gte: qty } } }) },
      update: { $inc: { 'variants.$.stock': -qty, stock: -qty, __v: 1 } },
    } })), { session })
    if (taken.modifiedCount !== items.length) throw new ApiError(409, 'OUT_OF_STOCK', 'Some items were just sold. Check your bag and try again.')
    if (found.discount) await Coupon.updateOne({ _id: found.coupon._id }, { $inc: { used: 1 } }, { session })

    const { subtotal, discount, deliveryFee, total } = found
    await Order.create([{ _id, number, checkoutKey: key, customer, email, address, coupon: found.discount ? code : '', subtotal, discount, deliveryFee, total, payment: { method, expiresAt: online ? new Date(Date.now() + PAY_MINUTES * 60_000) : null } }], { session })
    await SubOrder.create(parts.map(({ part, share, amount, takesQr }) => ({
      ...part, order: _id, number, history: [{ status: 'pending', at: new Date() }],
      ...(byQr && { deliveryShare: share }), ...(byQr && takesQr && { qr: { amount, expiresAt: new Date(Date.now() + QR_MINUTES * 60_000) } }),
    })), { session, ordered: true })
    if (customer) await Cart.updateOne({ user: customer }, { $pull: { items: { variant: { $in: items.map((i) => i.variant) } } }, $inc: { __v: 1 } }, { session })
  })
  try {
    await save()
  } catch (error) {
    if (!(error.code === 11000 && error.keyPattern?.checkoutKey)) throw error // the same request, twice at once
  }

  const order = await Order.findOne({ checkoutKey: key }).lean()
  if (String(order.customer) !== String(customer) || order.email !== email || order.address.phone !== address.phone) throw new ApiError(409, 'KEY_USED', 'This bag was already ordered with other contact details. Check your email or My orders before you order again.')
  const parts = await SubOrder.find({ order: order._id }).sort({ _id: 1 }).populate('seller', 'shopName slug qr').lean()
  const view = toCustomerOrder(order, parts)
  if (order._id.equals(_id)) {
    const rupees = (paisa) => `Rs. ${(paisa / 100).toLocaleString('en-IN')}`
    await Promise.all([
      // Shops hear about an online order when it is paid, and about a QR order when the buyer sends the transaction ID.
      tell(customer, online || byQr ? `Order ${number} is waiting for your payment.` : `Order ${number} is placed.`, `/account/orders/${number}`), !online && tellAdmins(`New order ${number}.`, '/admin/orders'),
      ...(online ? [] : parts.filter((p) => !p.qr)).map((p) => tellSeller(p.seller._id, `New order ${number}.`, `/seller/orders/${number}`)),
    ])
    sendLater(sendEmail, {
      to: email, subject: `Your order ${number}`,
      text: `Hello ${address.name},\n\nThank you. We have your order ${number}.${online ? ` Please pay within ${PAY_MINUTES} minutes, or it will be cancelled.` : byQr ? ` Please pay each shop's QR and send the transaction ID within ${QR_MINUTES} minutes, or those items will be cancelled: ${clientUrl}${customer ? '/account/orders' : '/track'}` : ''}\n\n${parts.flatMap((p) => p.items.map((i) => `${i.qty} x ${i.name} (${i.color}, ${i.size}) ${rupees(i.price * i.qty)}`)).join('\n')}\n\nDelivery ${rupees(order.deliveryFee)}\nTotal ${rupees(order.total)}\n\nTrack it at ${clientUrl}/track with this number and your mobile number.\n\nMY CLOTHING`,
    })
  }
  return view
}
