export const money = (n) => `Rs. ${Math.round(n || 0).toLocaleString('en-IN')}`
export const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
// The date where the shopper is, not in London.
export const today = () => new Date().toLocaleDateString('en-CA')
export const niceDate = (d) => new Date(`${d}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const finalPrice = (p) => (p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price)
export const offPct = (p) => Math.round((1 - finalPrice(p) / p.price) * 100)
export const average = (list) => (list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : 0)

// NOT real security. A backend must hash and check passwords.
export const hash = (text) => {
  let h = 2166136261
  for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return (h >>> 0).toString(16)
}

export const rules = {
  required: (v) => (String(v ?? '').trim() ? '' : 'This field is required.'),
  email: (v) => (/^\S+@\S+\.\S+$/.test(v || '') ? '' : 'Enter a valid email address.'),
  phone: (v) => (/^9[678]\d{8}$/.test(v || '') ? '' : 'Enter a 10-digit mobile number starting 96, 97 or 98.'),
  password: (v) => ((v || '').length >= 6 ? '' : 'Use at least 6 characters.'),
  pan: (v) => (/^\d{9}$/.test(v || '') ? '' : 'PAN is 9 digits.'),
  positive: (v) => (Number(v) > 0 ? '' : 'Enter a number above 0.'),
  whole: (v) => (v !== '' && Number.isInteger(Number(v)) && Number(v) >= 0 ? '' : 'Enter a whole number, 0 or more.'),
}

// Shrinks an uploaded image so it fits in localStorage.
export const readImage = (file, max = 500) =>
  new Promise((resolve, reject) => {
    if (!file?.type.startsWith('image/')) return reject(new Error('Choose an image file.'))
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const canvas = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k })
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.75))
    }
    img.onerror = () => reject(new Error('That image could not be read.'))
    img.src = url
  })
