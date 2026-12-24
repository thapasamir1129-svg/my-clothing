import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FiTrash2 } from 'react-icons/fi'
import { useStore } from '../store/store.jsx'
import * as act from '../store/actions.js'
import ProductImage from '../components/ProductImage.jsx'
import Waiting from '../components/Waiting.jsx'
import { FreeDelivery, Quantity, useSetQty } from '../components/Bag.jsx'
import { sizeName } from '../components/ProductCard.jsx'
import { Empty } from '../components/ui.jsx'
import { finalPrice, money } from '../lib/utils.js'

export function Summary({ q, code, setCode, children }) {
  const [draft, setDraft] = useState(code)
  const apply = () => setCode(draft.trim().toUpperCase())
  return (
    <aside className="self-start rounded-2xl bg-beige p-5">
      <h2 className="mb-3 text-xl">Order summary</h2>
      <div className="mb-4"><FreeDelivery subtotal={q.subtotal} /></div>
      <div className="mb-1 flex gap-2">
        <input className="input" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply() } }} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Coupon code" aria-label="Coupon code" />
        <button type="button" className="btn btn-light" onClick={apply}>Apply</button>
      </div>
      <p className={`mb-3 text-xs ${q.couponError ? 'text-red-700' : 'text-green-800'}`}>{q.couponError || (q.coupon ? `${q.coupon.code} applied.` : '')}</p>
      <dl className="space-y-1.5 text-sm">
        {[['Subtotal', money(q.subtotal)], ...(q.discount ? [['Discount', `− ${money(q.discount)}`]] : []), ['Delivery fee', q.delivery ? money(q.delivery) : 'Free']].map(([k, v]) => <div key={k} className="flex justify-between"><dt>{k}</dt><dd>{v}</dd></div>)}
        <div className="flex justify-between border-t border-ink/20 pt-2 text-lg font-semibold"><dt>Grand total</dt><dd>{money(q.total)}</dd></div>
      </dl>
      {children}
    </aside>
  )
}

export default function Cart() {
  const { db, bag, confirm } = useStore()
  const setQty = useSetQty()
  const go = useNavigate()
  const [code, setCode] = useState('')
  const q = act.quote(db, code)
  if (!bag.ready) return <Waiting on={bag} title="Your bag could not be loaded" />
  if (!q.lines.length) return <Empty title="Your bag is empty" text="Items you add will show up here."><Link className="btn btn-dark" to="/shop">Continue shopping</Link></Empty>
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div>
        <h1 className="mb-4 text-3xl">Your bag</h1>
        <ul className="divide-y divide-ink/10">
          {q.lines.map((l) => (
            <li key={l.productId + l.size + l.color} className="flex gap-4 py-4">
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
      <Summary q={q} code={code} setCode={setCode}>
        <button className="btn btn-dark mt-4 w-full" onClick={() => go('/checkout', { state: { code } })}>Proceed to checkout</button>
      </Summary>
    </div>
  )
}
