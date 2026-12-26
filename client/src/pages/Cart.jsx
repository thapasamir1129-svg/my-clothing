import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FiTrash2 } from 'react-icons/fi'
import { useStore } from '../store/store.jsx'
import { useQuote } from '../features/orders/useQuote.js'
import ProductImage from '../components/ProductImage.jsx'
import Waiting from '../components/Waiting.jsx'
import { FreeDelivery, Quantity, useSetQty } from '../components/Bag.jsx'
import { sizeName } from '../components/ProductCard.jsx'
import { Empty } from '../components/ui.jsx'
import { finalPrice, money } from '../lib/utils.js'

// quote: the answer of useQuote. The first one is short to wait for, and later ones replace it in place.
export function Summary({ quote, code, setCode, children }) {
  const q = quote.data
  const [draft, setDraft] = useState(code)
  const apply = () => setCode(draft.trim().toUpperCase())
  return (
    <aside className="self-start rounded-2xl bg-beige p-5">
      <h2 className="mb-3 text-xl">Order summary</h2>
      {!q ? (quote.error ? <div role="alert" className="text-sm"><p>{quote.error.message}</p><button type="button" className="btn btn-light btn-sm mt-2" onClick={quote.retry}>Try again</button></div> : <p role="status">Working out the total…</p>) : <>
      <div className="mb-4"><FreeDelivery subtotal={q.subtotal} /></div>
      <div className="mb-1 flex gap-2">
        <input className="input" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply() } }} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Coupon code" aria-label="Coupon code" />
        <button type="button" className="btn btn-light" onClick={apply}>Apply</button>
      </div>
      <p className={`mb-3 text-xs ${q.couponError ? 'text-red-700' : 'text-green-800'}`}>{q.couponError || (q.coupon ? `${q.coupon} applied.` : '')}</p>
      <dl className={`space-y-1.5 text-sm ${quote.loading ? 'opacity-60' : ''}`}>
        {[['Subtotal', money(q.subtotal)], ...(q.discount ? [['Discount', `− ${money(q.discount)}`]] : []), ['Delivery fee', q.delivery ? money(q.delivery) : 'Free']].map(([k, v]) => <div key={k} className="flex justify-between"><dt>{k}</dt><dd>{v}</dd></div>)}
        <div className="flex justify-between border-t border-ink/20 pt-2 text-lg font-semibold"><dt>Grand total</dt><dd>{money(q.total)}</dd></div>
      </dl>
      {quote.error && <p role="alert" className="mt-3 text-sm text-red-700">{quote.error.message}</p>}
      {q.problems.length > 0 && <ul role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{q.problems.map((p) => <li key={p.variant}>{p.message}</li>)}</ul>}
      </>}
      {children}
    </aside>
  )
}

export default function Cart() {
  const { bag, confirm } = useStore()
  const setQty = useSetQty()
  const go = useNavigate()
  const [code, setCode] = useState('')
  const quote = useQuote(bag.lines, code)
  if (!bag.ready) return <Waiting on={bag} title="Your bag could not be loaded" />
  if (!bag.lines.length) return <Empty title="Your bag is empty" text="Items you add will show up here."><Link className="btn btn-dark" to="/shop">Continue shopping</Link></Empty>
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div>
        <h1 className="mb-4 text-3xl">Your bag</h1>
        <ul className="divide-y divide-ink/10">
          {bag.lines.map((l) => (
            <li key={l.variant} className="flex gap-4 py-4">
              <Link to={`/product/${l.productId}`} className="w-24 shrink-0 self-start rounded-xl bg-mist p-2"><ProductImage product={l.product} color={l.color} /></Link>
              <div className="min-w-0 flex-1">
                <Link to={`/product/${l.productId}`} className="link">{l.product.name}</Link>
                <p className="text-sm text-ink/60">{l.color}, {sizeName(l.size)} · {money(finalPrice(l.product))}</p>
                <div className="mt-2 flex items-center gap-3">
                  <Quantity line={l} />
                  <button className="p-2 text-red-700" aria-label={`Remove ${l.product.name}`} onClick={() => confirm(`Remove ${l.product.name} from your bag?`, () => setQty(l, 0, 'Removed.'))}><FiTrash2 /></button>
                </div>
              </div>
              <p className="font-medium">{money(finalPrice(l.product) * l.qty)}</p>
            </li>
          ))}
        </ul>
        <Link className="btn btn-light mt-4" to="/shop">Continue shopping</Link>
      </div>
      <Summary quote={quote} code={code} setCode={setCode}>
        <button className="btn btn-dark mt-4 w-full" onClick={() => go('/checkout', { state: { code } })}>Proceed to checkout</button>
      </Summary>
    </div>
  )
}
