// Every change to the mock database. These map onto future Express endpoints.
import { ORDER_FLOW } from '../data/seed.js'
import { finalPrice, hash, money, today, uid } from '../lib/utils.js'

export const me = (d) => d.users.find((u) => u.id === d.session) || null
export const myShop = (d) => d.sellers.find((s) => s.userId === d.session) || null

const fail = (message) => { throw new Error(message) }
export const notify = (d, to, text) => d.notifications.unshift({ id: uid('n'), to, text, date: today(), read: false })

export function register(d, { name, email, phone, password }, role = 'customer') {
  const mail = email.trim().toLowerCase()
  if (d.users.some((u) => u.email === mail)) fail('An account with that email already exists.')
  const user = { id: uid('u'), role, name, email: mail, phone, pass: hash(password), addresses: [], wishlist: [], active: true }
  d.users.push(user)
  d.session = user.id
  return user
}

export function login(d, email, password) {
  const user = d.users.find((u) => u.email === email.trim().toLowerCase() && u.pass === hash(password))
  if (!user) fail('Email or password is not correct.')
  if (!user.active) fail('This account is suspended. Contact support.')
  d.session = user.id
  return user
}

export function toggleWish(d, productId) {
  const user = me(d)
  if (user?.role !== 'customer') fail('Log in as a customer to use the wishlist.')
  const has = user.wishlist.includes(productId)
  user.wishlist = has ? user.wishlist.filter((x) => x !== productId) : [...user.wishlist, productId]
  return !has
}

const sameLine = (a, b) => a.productId === b.productId && a.size === b.size && a.color === b.color
const inCart = (d, productId) => d.cart.filter((l) => l.productId === productId).reduce((n, l) => n + l.qty, 0)

export function addToCart(d, productId, size, color, qty = 1) {
  const p = d.products.find((x) => x.id === productId)
  if (!p || !p.active) fail('This product is no longer available.')
  if (inCart(d, productId) + qty > p.stock) fail(p.stock ? `Only ${p.stock} in stock.` : 'This product is out of stock.')
  const line = { productId, size, color, qty }
  const found = d.cart.find((l) => sameLine(l, line))
  if (found) found.qty += qty
  else d.cart.push(line)
}

export function setQty(d, line, qty) {
  const found = d.cart.find((l) => sameLine(l, line))
  if (!found) return
  if (qty < 1) { d.cart = d.cart.filter((l) => l !== found); return }
  const p = d.products.find((x) => x.id === line.productId)
  if (inCart(d, p.id) - found.qty + qty > p.stock) fail(`Only ${p.stock} in stock.`)
  found.qty = qty
}

export const cartLines = (d) =>
  d.cart.map((l) => ({ ...l, product: d.products.find((p) => p.id === l.productId && p.active) })).filter((l) => l.product)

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
  for (const l of q.lines) if (inCart(d, l.productId) > l.product.stock) fail(`${l.product.name} does not have enough stock.`)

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
    for (const l of lines) { const p = d.products.find((x) => x.id === l.productId); p.stock -= l.qty; p.sold += l.qty }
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
    o.items.forEach((i) => { const p = d.products.find((x) => x.id === i.productId); if (p) { p.stock += i.qty; p.sold = Math.max(0, p.sold - i.qty) } })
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

export function saveProduct(d, data) {
  const shop = myShop(d)
  const admin = me(d)?.role === 'admin'
  const old = d.products.find((p) => p.id === data.id)
  if (!admin && shop?.status !== 'Approved') fail('Only approved sellers can manage products.')
  if (old && !admin && old.sellerId !== shop.id) fail('This product belongs to another seller.')
  if (d.products.some((p) => p.sku === data.sku && p.id !== data.id)) fail('That SKU is already used.')
  if (old) {
    const back = !old.stock && data.stock > 0
    Object.assign(old, data, { sellerId: old.sellerId })
    if (back) {
      d.waitlist.filter((w) => w.productId === old.id).forEach((w) => notify(d, w.userId, `${old.name} is back in stock.`))
      d.waitlist = d.waitlist.filter((w) => w.productId !== old.id)
    }
  }
  else d.products.unshift({ ...data, id: uid('p'), sellerId: shop.id, added: today(), sold: 0, views: 0, flash: false, active: true })
}

export function joinWaitlist(d, productId) {
  const user = me(d)
  if (user?.role !== 'customer') fail('Log in as a customer and we will tell you when it is back.')
  if (!d.waitlist.some((w) => w.productId === productId && w.userId === user.id)) d.waitlist.push({ productId, userId: user.id })
}

export function removeProduct(d, id) {
  const p = d.products.find((x) => x.id === id)
  if (!p || (me(d)?.role !== 'admin' && p.sellerId !== myShop(d)?.id)) fail('You cannot delete this product.')
  d.products = d.products.filter((x) => x.id !== id)
  d.cart = d.cart.filter((l) => l.productId !== id)
}

export function applySeller(d, form) {
  let user = me(d)
  if (user && myShop(d)) fail('You already have a seller application.')
  if (user) fail('Log out first, then register a separate seller account.')
  user = register(d, { name: form.name, email: form.email, phone: form.phone, password: form.password }, 'seller')
  d.sellers.push({
    id: uid('s'), userId: user.id, shopName: form.shopName, address: form.address, type: form.type, pan: form.pan, panFile: form.panFile,
    logo: form.logo, description: form.description, status: 'Pending', note: '', date: today(),
    bank: { bankName: form.bankName, holder: form.holder, accountLast4: form.account.slice(-4), esewa: form.esewa, khalti: form.khalti, mobile: form.mobile, qr: form.qr },
  })
  notify(d, 'admin', `New seller application: ${form.shopName}.`)
}

export function reviewSeller(d, sellerId, status, note = '') {
  if (me(d)?.role !== 'admin') fail('Admins only.')
  const s = d.sellers.find((x) => x.id === sellerId)
  Object.assign(s, { status, note })
  notify(d, s.id, `Your application is now ${status.toLowerCase()}.`)
}
