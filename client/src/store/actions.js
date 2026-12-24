// Every change to the mock database. These map onto future Express endpoints.
import { ORDER_FLOW } from '../data/seed.js'
import { finalPrice, money, today, uid } from '../lib/utils.js'

export const me = (d) => d.users.find((u) => u.id === d.session) || null
export const myShop = (d) => (d.session && d.sellers.find((s) => s.userId === d.session)) || null

const fail = (message) => { throw new Error(message) }
export const notify = (d, to, text) => d.notifications.unshift({ id: uid('n'), to, text, date: today(), read: false })

// Links the signed-in account to its demo data (orders, wishlist, addresses), matched by email.
export function syncAccount(d, account) {
  if (!account) { d.session = null; return }
  let user = d.users.find((u) => u.email === account.email)
  if (!user) d.users.push(user = { id: account.id, email: account.email, addresses: [], wishlist: [], active: true })
  Object.assign(user, { name: account.name, phone: account.phone, role: account.role })
  d.session = user.id
}

// Copies the server's catalogue into the demo data, which the bag and checkout still use.
export function syncCatalog(d, { categories, products, sellers }) {
  const soldOut = new Set(d.products.filter((p) => !p.stock).map((p) => p.id))
  Object.assign(d, { categories, products, sellers: sellers.map(({ mine, owner, ...s }) => ({ ...s, owner, userId: mine ? d.session : undefined })) })
  const back = new Set(products.filter((p) => p.stock && soldOut.has(p.id)).map((p) => p.id))
  d.waitlist.filter((w) => back.has(w.productId)).forEach((w) => notify(d, w.userId, `${products.find((p) => p.id === w.productId).name} is back in stock.`))
  d.waitlist = d.waitlist.filter((w) => !back.has(w.productId))
}

export function toggleWish(d, productId) {
  const user = me(d)
  if (user?.role !== 'customer') fail('Log in as a customer to use the wishlist.')
  const has = user.wishlist.includes(productId)
  user.wishlist = has ? user.wishlist.filter((x) => x !== productId) : [...user.wishlist, productId]
  return !has
}

const sameLine = (a, b) => a.productId === b.productId && a.size === b.size && a.color === b.color

// Stock belongs to one colour and size.
export const variantOf = (product, color, size) => product.variants.find((v) => v.color === color && v.size === size)
export const stockOf = (product, color, size) => variantOf(product, color, size)?.stock || 0
function moveStock(d, item, change) {
  const p = d.products.find((x) => x.id === item.productId)
  const v = p && variantOf(p, item.color, item.size)
  if (!v) return
  v.stock += change; p.stock += change; p.sold = Math.max(0, p.sold - change)
}

export function addToCart(d, productId, size, color, qty = 1) {
  const p = d.products.find((x) => x.id === productId)
  if (!p?.listed) fail('This product is no longer available.')
  const line = { productId, size, color, qty }
  const found = d.cart.find((l) => sameLine(l, line))
  const stock = stockOf(p, color, size)
  if ((found?.qty || 0) + qty > stock) fail(stock ? `Only ${stock} in stock in this colour and size.` : 'This colour and size is sold out.')
  if (found) found.qty += qty
  else d.cart.push(line)
}

export function setQty(d, line, qty) {
  const found = d.cart.find((l) => sameLine(l, line))
  if (!found) return
  if (qty < 1) { d.cart = d.cart.filter((l) => l !== found); return }
  const p = d.products.find((x) => x.id === line.productId)
  const stock = p ? stockOf(p, line.color, line.size) : 0
  if (qty > found.qty && qty > stock) fail(`Only ${stock} in stock.`)
  found.qty = qty
}

export const cartLines = (d) =>
  d.cart.map((l) => ({ ...l, product: d.products.find((p) => p.id === l.productId && p.listed) })).filter((l) => l.product)

export function quote(d, code = '', district = 'Kathmandu') {
  const lines = cartLines(d)
  const sum = (list) => list.reduce((s, l) => s + finalPrice(l.product) * l.qty, 0)
  const subtotal = sum(lines)
  let discount = 0, couponError = '', coupon = null
  if (code) {
    coupon = d.coupons.find((c) => c.code === code.trim().toUpperCase() && c.active) || null
    const eligible = coupon ? sum(lines.filter((l) => !coupon.sellerId || l.product.sellerId === coupon.sellerId)) : 0
    if (!coupon) couponError = 'That coupon code is not valid.'
    else if (!eligible) couponError = 'This coupon does not apply to the items in your cart.'
    else if (eligible < coupon.min) couponError = `Add ${money(coupon.min - eligible)} more of eligible items to use this coupon.`
    else discount = Math.min(eligible, coupon.type === 'percent' ? Math.round((eligible * coupon.value) / 100) : coupon.value)
    if (couponError) coupon = null
  }
  const valley = ['Kathmandu', 'Lalitpur', 'Bhaktapur'].includes(district)
  const delivery = !lines.length || subtotal >= d.settings.freeFrom ? 0 : valley ? d.settings.feeValley : d.settings.feeOutside
  return { lines, subtotal, discount, delivery, total: subtotal - discount + delivery, coupon, couponError }
}

// One order per seller, so each seller only ever sees their own items.
export function placeOrder(d, { address, method, code }) {
  const user = me(d)
  if (user && user.role !== 'customer') fail('Seller and admin accounts cannot place orders.')
  const customerId = user?.id || 'guest'
  const q = quote(d, code, address.district)
  if (!q.lines.length) fail('Your cart is empty.')
  for (const l of q.lines) if (l.qty > stockOf(l.product, l.color, l.size)) fail(`${l.product.name} does not have enough stock.`)

  const sellers = [...new Set(q.lines.map((l) => l.product.sellerId))]
  const eligible = (l) => q.coupon && (!q.coupon.sellerId || q.coupon.sellerId === l.product.sellerId)
  const value = (l) => finalPrice(l.product) * l.qty
  const eligibleTotal = q.lines.filter(eligible).reduce((s, l) => s + value(l), 0)
  let discountLeft = q.discount
  const base = 1000 + d.orders.length

  const ids = sellers.map((sellerId, i) => {
    const lines = q.lines.filter((l) => l.product.sellerId === sellerId)
    const subtotal = lines.reduce((s, l) => s + value(l), 0)
    const share = eligibleTotal ? Math.min(discountLeft, Math.round((q.discount * lines.filter(eligible).reduce((s, l) => s + value(l), 0)) / eligibleTotal)) : 0
    discountLeft -= share
    const delivery = i === 0 ? q.delivery : 0
    const id = `MC-${base + i + 1}`
    d.orders.unshift({
      id, customerId, sellerId, status: 'Pending', date: today(), subtotal, discount: share, delivery, total: subtotal - share + delivery,
      items: lines.map((l) => ({ productId: l.productId, name: l.product.name, size: l.size, color: l.color, qty: l.qty, price: finalPrice(l.product) })),
      payment: { method, status: method === 'Cash on Delivery' ? 'Pay on delivery' : 'Awaiting payment', ref: '' },
      address, history: [{ status: 'Pending', date: today() }],
    })
    for (const l of lines) moveStock(d, l, -l.qty)
    notify(d, sellerId, `New order ${id}.`)
    return id
  })
  if (user) notify(d, user.id, `Order placed: ${ids.join(', ')}.`)
  else d.guestOrders.push(...ids)
  notify(d, 'admin', `New order: ${ids.join(', ')}.`)
  d.cart = []
  return ids
}

// Orders this browser may open: the customer's own, or ones it placed as a guest.
export const canSee = (d, o) => (o.customerId === 'guest' ? d.guestOrders.includes(o.id) : o.customerId === d.session)

// Guests have no account, so an order is found by its number and the phone number on it.
export const findOrder = (d, id, phone) =>
  d.orders.find((o) => o.id === id.trim().toUpperCase().replace(/^(?!MC-)/, 'MC-') && o.address.phone === phone.trim()) || null

export function submitPayment(d, orderIds, ref) {
  d.orders.filter((o) => orderIds.includes(o.id) && canSee(d, o)).forEach((o) => {
    o.payment = { ...o.payment, ref, status: 'Awaiting verification' }
  })
  notify(d, 'admin', `Payment reference to verify for ${orderIds.join(', ')}.`)
}

export function setOrderStatus(d, orderId, status) {
  const o = d.orders.find((x) => x.id === orderId)
  const user = me(d)
  if (!o || !user) fail('Order not found.')
  const allowed =
    user.role === 'admin' ||
    (user.role === 'seller' && myShop(d)?.id === o.sellerId) ||
    (user.role === 'customer' && o.customerId === user.id && status === 'Cancelled' && ['Pending', 'Accepted'].includes(o.status))
  if (!allowed) fail('You cannot change this order.')
  if (['Delivered', 'Rejected', 'Cancelled'].includes(o.status)) fail(`This order is already ${o.status.toLowerCase()}.`)
  if (ORDER_FLOW.includes(status) && ORDER_FLOW.indexOf(status) <= ORDER_FLOW.indexOf(o.status)) fail('An order can only move forward.')
  o.status = status
  o.history.push({ status, date: today() })
  if (status === 'Delivered' && o.payment.method === 'Cash on Delivery') o.payment.status = 'Paid'
  if (status === 'Rejected' || status === 'Cancelled') {
    o.items.forEach((i) => moveStock(d, i, i.qty))
    if (['Paid', 'Awaiting verification'].includes(o.payment.status)) {
      d.refunds.unshift({ id: uid('rf'), orderId: o.id, userId: o.customerId, type: 'Refund', reason: `Order ${status.toLowerCase()}`, amount: o.total, status: 'Requested', date: today() })
    } else o.payment.status = 'Cancelled'
  }
  notify(d, o.customerId, `Order ${o.id} is now ${status.toLowerCase()}.`)
}

export function requestReturn(d, orderId, type, reason) {
  const o = d.orders.find((x) => x.id === orderId && x.customerId === d.session)
  if (!o || o.status !== 'Delivered') fail('Only delivered orders can be returned.')
  if (d.refunds.some((r) => r.orderId === orderId && r.status !== 'Rejected')) fail('A request already exists for this order.')
  d.refunds.unshift({ id: uid('rf'), orderId, userId: d.session, type, reason, amount: o.total - o.delivery, status: 'Requested', date: today() })
  notify(d, 'admin', `${type} request for ${orderId}.`)
}

export function joinWaitlist(d, productId) {
  const user = me(d)
  if (user?.role !== 'customer') fail('Log in as a customer and we will tell you when it is back.')
  if (!d.waitlist.some((w) => w.productId === productId && w.userId === user.id)) d.waitlist.push({ productId, userId: user.id })
}
