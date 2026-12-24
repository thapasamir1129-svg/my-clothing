// Turns server orders into the shape the pages use: rupees, plain dates and readable names.
const rupees = (paisa) => paisa / 100
export const label = (s) => { const t = s.replaceAll('_', ' '); return t[0].toUpperCase() + t.slice(1) }
export const day = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' }) // 2026-12-24
export const METHODS = { cod: 'Cash on Delivery', esewa: 'eSewa', khalti: 'Khalti' }

export const toOrder = (o) => ({
  id: o.number, date: day(o.createdAt), status: label(o.status), steps: o.steps,
  items: o.items.map((i) => ({ productId: i.product, name: i.name, sku: i.sku, color: i.color, size: i.size, qty: i.qty, price: rupees(i.price) })),
  subtotal: rupees(o.subtotal), discount: rupees(o.discount), total: rupees(o.total), commission: rupees(o.commission), net: rupees(o.net),
  payment: { method: METHODS[o.payment.method], status: label(o.payment.status), ref: o.payment.ref },
  address: { ...o.address, email: o.email },
  history: o.history.map((h) => ({ status: label(h.status), date: day(h.at) })),
})

export const monthName = (month) => new Date(`${month}-01T00:00`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })

// The last few months up to today, with 0 for months without sales, so gaps are visible in the chart.
export function lastMonths(months, count = 6, now = new Date()) {
  const [year, month] = day(now).split('-').map(Number)
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - count + i, 1)).toISOString().slice(0, 7)
    return [monthName(d), rupees(months.find((m) => m.month === d)?.sales || 0)]
  })
}
