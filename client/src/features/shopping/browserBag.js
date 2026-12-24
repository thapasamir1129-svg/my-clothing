// A guest's bag: only IDs and quantities. Names, prices and stock always come from the server.
const KEY = 'my-clothing-bag'

export function readBag() {
  try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] }
}
export function writeBag(items) {
  try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* the bag still works until the page is closed */ }
}

// Takes over the bag saved by older versions of the site.
export function adoptOldBag(lines) {
  if (!readBag().length) writeBag(lines.map(({ productId, size, color, qty }) => ({ product: productId, size, color, qty })))
}

// Joins saved items with products. Old items name a colour and size instead of a variant.
export const matchItems = (items, products) => items.flatMap((item) => {
  const product = products.find((p) => p.id === item.product)
  const variant = product?.variants.find((v) => (item.variant ? v.id === item.variant : v.color === item.color && v.size === item.size))
  return variant ? [{ variant: variant.id, qty: item.qty, product }] : []
})
