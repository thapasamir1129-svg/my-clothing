export const isSale = (o) => !['Rejected', 'Cancelled'].includes(o.status)
export const net = (o) => o.subtotal - o.discount
export const byDate = (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)

export function monthly(orders, pick = net) {
  const m = {}
  orders.filter(isSale).forEach((o) => { const k = o.date.slice(0, 7); m[k] = (m[k] || 0) + pick(o) })
  return Object.entries(m).sort(([a], [b]) => a.localeCompare(b))
}

export function group(list, key, pick) {
  const m = {}
  list.forEach((x) => { const k = key(x); m[k] = (m[k] || 0) + pick(x) })
  return Object.entries(m).sort((a, b) => b[1] - a[1])
}

// What a seller has earned after commission, from delivered and paid orders only.
export const earned = (db, orders) =>
  orders.filter((o) => o.status === 'Delivered' && o.payment.status === 'Paid').reduce((s, o) => s + net(o) * (1 - db.settings.commission / 100), 0)

export const balance = (db, shopId) =>
  Math.round(earned(db, db.orders.filter((o) => o.sellerId === shopId)) -
    db.payouts.filter((p) => p.sellerId === shopId && p.status !== 'Rejected').reduce((s, p) => s + p.amount, 0))

export function downloadCsv(name, rows) {
  const cell = (v) => {
    let t = String(v ?? '')
    if (/^[=+\-@]/.test(t)) t = `'${t}` // stop spreadsheet formulas from running
    return `"${t.replace(/"/g, '""')}"`
  }
  const blob = new Blob([rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' })
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
  a.click()
  URL.revokeObjectURL(a.href)
}
