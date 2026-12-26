export const money = (n) => `Rs. ${Math.round(n || 0).toLocaleString('en-IN')}`
// With paisa when there are any, for amounts that someone has to pay exactly.
export const exactMoney = (n) => `Rs. ${n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`
// The date where the shopper is, not in London.
export const today = () => new Date().toLocaleDateString('en-CA')
export const niceDate = (d) => new Date(`${d}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const finalPrice = (p) => (p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price)
export const offPct = (p) => Math.round((1 - finalPrice(p) / p.price) * 100)
export const average = (list) => (list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : 0)

// Text between two lengths, spaces around it not counted. The server has the same limits.
export const between = (min, max) => (v) => {
  const { length } = String(v ?? '').trim()
  return !length ? 'This field is required.' : length < min ? `Use at least ${min} characters.` : length > max ? `Use ${max} characters or fewer.` : ''
}
export const rules = {
  required: (v) => (String(v ?? '').trim() ? '' : 'This field is required.'),
  email: (v) => (/^\S+@\S+\.\S+$/.test(v || '') ? '' : 'Enter a valid email address.'),
  phone: (v) => (/^9[678]\d{8}$/.test(v || '') ? '' : 'Enter a 10-digit mobile number starting 96, 97 or 98.'),
  password: (v) => ((v || '').length >= 8 ? '' : 'Use at least 8 characters.'),
  pan: (v) => (/^\d{9}$/.test(v || '') ? '' : 'PAN is 9 digits.'),
  positive: (v) => (Number(v) > 0 ? '' : 'Enter a number above 0.'),
  whole: (v) => (v !== '' && Number.isInteger(Number(v)) && Number(v) >= 0 ? '' : 'Enter a whole number, 0 or more.'),
}

// Stock belongs to one colour and size.
export const variantOf = (product, color, size) => product.variants.find((v) => v.color === color && v.size === size)
export const stockOf = (product, color, size) => variantOf(product, color, size)?.stock || 0
