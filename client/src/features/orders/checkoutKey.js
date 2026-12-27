// Each checkout has a key, and the server makes only one order per key. The key is kept until the order is confirmed,
// so trying again after a lost answer finds the first order, even when the page was reloaded. Another bag gets another key.
const KEY = 'my-clothing-checkout'
let kept = null // used when storage is blocked

function read() {
  try { return JSON.parse(sessionStorage.getItem(KEY)) || kept } catch { return kept }
}
export function checkoutKey(userId, items) {
  const bag = JSON.stringify([userId || 'guest', items.map((i) => `${i.variant}:${i.qty}`).sort()])
  const saved = read()
  if (saved?.bag === bag) return saved.key
  kept = { bag, key: crypto.randomUUID() }
  try { sessionStorage.setItem(KEY, JSON.stringify(kept)) } catch { /* kept until the page is closed */ }
  return kept.key
}
export function forgetCheckoutKey() {
  kept = null
  try { sessionStorage.removeItem(KEY) } catch { /* nothing was stored */ }
}
