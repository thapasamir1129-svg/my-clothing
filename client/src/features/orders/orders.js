// Turns server orders into the shape the pages use: rupees, plain dates and readable names.
const rupees = (paisa) => paisa / 100
export const label = (s) => { const t = s.replaceAll('_', ' '); return t[0].toUpperCase() + t.slice(1) }
export const day = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' }) // 2026-12-24
const clock = (iso) => new Date(iso).toLocaleTimeString('en-US', { timeZone: 'Asia/Kathmandu', hour: 'numeric', minute: '2-digit' })
export const METHODS = { cod: 'Cash on Delivery', qr: "Pay to seller's QR", esewa: 'eSewa', khalti: 'Khalti' }

export const STEPS = ['Pending', 'Accepted', 'Processing', 'Shipped', 'Delivered']

const toItem = (i) => ({ productId: i.product, name: i.name, sku: i.sku, color: i.color, size: i.size, qty: i.qty, price: rupees(i.price) })
const toHistory = (h) => ({ status: label(h.status), date: day(h.at) })

export const toOrder = (o) => ({
  id: o.number, date: day(o.createdAt), status: label(o.status), steps: o.steps,
  items: o.items.map(toItem), cancelReason: o.cancelReason,
  subtotal: rupees(o.subtotal), discount: rupees(o.discount), total: rupees(o.total), commission: rupees(o.commission), net: rupees(o.net),
  payment: { method: METHODS[o.payment.method], status: label(o.payment.status), ref: o.payment.ref },
  delivery: rupees(o.delivery || 0), qr: o.qr && { ...o.qr, amount: rupees(o.qr.amount) },
  address: { ...o.address, email: o.email },
  history: o.history.map(toHistory),
})

// The whole order, with one part for each shop.
export const toAdminOrder = (o) => ({
  id: o.number, date: day(o.createdAt), status: label(o.status), guest: o.guest, address: { ...o.address, email: o.email },
  subtotal: rupees(o.subtotal), discount: rupees(o.discount), delivery: rupees(o.deliveryFee), total: rupees(o.total),
  payment: { method: METHODS[o.payment.method], status: label(o.payment.status), ref: o.payment.ref },
  parts: o.parts.map((p) => ({
    id: p.id, shop: p.shop, status: label(p.status), payment: label(p.payment), canCancel: p.canCancel, cancelReason: p.cancelReason, items: p.items.map(toItem), history: p.history.map(toHistory),
    discount: rupees(p.discount), total: rupees(p.total), commission: rupees(p.commission), method: METHODS[p.method], delivery: rupees(p.delivery || 0), qr: p.qr && { ...p.qr, amount: rupees(p.qr.amount) },
  })),
})

export const monthName = (month) => new Date(`${month}-01T00:00`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })

// The last few months up to today, with 0 for months without sales, so gaps are visible in the chart.
export function lastMonths(months, count = 6, key = 'sales', now = new Date()) {
  const [year, month] = day(now).split('-').map(Number)
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - count + i, 1)).toISOString().slice(0, 7)
    return [monthName(d), rupees(months.find((m) => m.month === d)?.[key] || 0)]
  })
}

// The buyer's own order. Tracking by number leaves out the address and email.
export const toBuyerOrder = (o) => ({
  id: o.number, date: day(o.createdAt), status: label(o.status), email: o.email, address: o.address,
  subtotal: rupees(o.subtotal), discount: rupees(o.discount), delivery: rupees(o.deliveryFee), total: rupees(o.total),
  payment: { method: METHODS[o.payment.method], status: o.payment.canPay ? 'Not paid yet' : label(o.payment.status), ref: o.payment.ref, canPay: !!o.payment.canPay, payBefore: o.payment.expiresAt ? clock(o.payment.expiresAt) : '' },
  parts: o.parts.map((p) => ({
    id: p.id, shop: p.shop, shopSlug: p.shopSlug, status: label(p.status), canCancel: p.canCancel, canReturn: p.canReturn, cancelReason: p.cancelReason,
    request: p.request && { type: label(p.request.type), status: label(p.request.status), note: p.request.note },
    payment: label(p.payment), method: METHODS[p.method], due: rupees(p.due), qr: p.qr && { ...p.qr, amount: rupees(p.qr.amount), sendBefore: clock(p.qr.expiresAt) },
    items: p.items.map(toItem), history: p.history.map(toHistory),
  })),
})
