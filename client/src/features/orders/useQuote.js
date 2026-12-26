import { useEffect, useState } from 'react'
import { api } from '../../api/client.js'

const rupees = (paisa) => paisa / 100
export const toItems = (lines) => lines.map(({ productId, variant, qty }) => ({ product: productId, variant, qty }))

// Asks the server what this bag costs. Prices, coupons and delivery are never worked out in the browser.
// While a new answer loads, the previous one stays on screen.
export function useQuote(lines, code = '', district = 'Kathmandu') {
  const key = lines.length ? JSON.stringify({ items: toItems(lines), code, district }) : ''
  const [state, setState] = useState({})
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (!key) return
    let current = true
    api.post('/checkout/quote', JSON.parse(key)).then(
      ({ data: q }) => current && setState({ key, data: { ...q, exactTotal: q.total, subtotal: rupees(q.subtotal), discount: rupees(q.discount), delivery: rupees(q.deliveryFee), total: rupees(q.total), shops: q.shops.map((s) => ({ ...s, amount: rupees(s.amount) })) } }),
      (error) => current && setState((s) => ({ ...s, key, error })),
    )
    return () => { current = false }
  }, [key, tries])
  const loading = !!key && state.key !== key
  return { data: state.data, loading, error: loading ? null : state.error, retry: () => { setState((s) => ({ data: s.data })); setTries((n) => n + 1) } }
}
