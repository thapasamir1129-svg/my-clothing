import { VALLEY } from '../config/districts.js'

// Shares a discount between shops by how much each one sold, down to the last paisa.
export function shareOut(discount, amounts) {
  const total = amounts.reduce((a, b) => a + b, 0)
  const shares = amounts.map((a) => (total ? Math.floor((discount * a) / total) : 0))
  let left = discount - shares.reduce((a, b) => a + b, 0)
  for (let i = 0; left > 0; i = (i + 1) % shares.length) if (shares[i] < amounts[i]) { shares[i]++; left-- }
  return shares
}

// Every shop sends its own parcel, so they share the delivery fee equally. Used when each shop is paid separately.
export const splitFee = (fee, count) => Array.from({ length: count }, (_, i) => Math.floor(fee / count) + (i < fee % count ? 1 : 0))

// Why a coupon cannot be used, or '' if it can. eligible: paisa of the items it covers.
export function couponProblem(coupon, eligible, now = new Date()) {
  if (!coupon?.active) return 'That coupon code is not valid.'
  if (coupon.endsAt && coupon.endsAt < now) return 'This coupon has ended.'
  if (coupon.maxUses != null && coupon.used >= coupon.maxUses) return 'This coupon has been used up.'
  if (!eligible) return 'This coupon does not apply to the items in your bag.'
  if (eligible < coupon.min) return `Add Rs. ${Math.ceil((coupon.min - eligible) / 100).toLocaleString('en-IN')} more of eligible items to use this coupon.`
  return ''
}

// The one place where an order's totals are worked out. Everything is in paisa.
// lines: [{ product (with its seller loaded), qty }]. couponCode: what the shopper typed; coupon: what was found.
export function priceOrder({ lines, coupon, couponCode = '', settings, district }) {
  const shops = new Map()
  for (const { product, qty } of lines) shops.set(product.seller.id, (shops.get(product.seller.id) || 0) + product.finalPrice * qty)
  const subtotal = [...shops.values()].reduce((a, b) => a + b, 0)

  let discount = 0, couponError = ''
  const discounts = {} // { [shopId]: { shop } or { platform } }, depending on who pays for it
  if (couponCode) {
    const covered = [...shops].filter(([id]) => coupon && (!coupon.seller || String(coupon.seller) === id))
    const eligible = covered.reduce((sum, [, amount]) => sum + amount, 0)
    couponError = couponProblem(coupon, eligible)
    if (!couponError) {
      discount = Math.min(eligible, coupon.type === 'percent' ? Math.round((eligible * coupon.value) / 100) : coupon.value)
      shareOut(discount, covered.map(([, amount]) => amount)).forEach((share, i) => { discounts[covered[i][0]] = { [coupon.seller ? 'shop' : 'platform']: share } })
    }
  }
  const free = !subtotal || (settings.freeFrom > 0 && subtotal >= settings.freeFrom)
  const deliveryFee = free ? 0 : VALLEY.includes(district) ? settings.feeValley : settings.feeOutside
  return { subtotal, discount, discounts, couponError, deliveryFee, total: subtotal - discount + deliveryFee }
}
