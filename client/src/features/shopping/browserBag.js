// A guest's bag: only IDs and quantities. Names, prices and stock always come from the server.
const KEY = 'my-clothing-bag'

export function readBag() {
  try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] }
}
export function writeBag(items) {
  try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* the bag still works until the page is closed */ }
}

// Joins saved items with products, and leaves out what is no longer sold.
export const matchItems = (items, products) => items.flatMap((item) => {
  const product = products.find((p) => p.id === item.product)
  const variant = product?.variants.find((v) => v.id === item.variant)
  return variant ? [{ variant: variant.id, qty: item.qty, product }] : []
})
