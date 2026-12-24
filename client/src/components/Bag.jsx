import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FiX } from 'react-icons/fi'
import { useDispatch } from 'react-redux'
import { setBagQty } from '../features/shopping/shoppingSlice.js'
import { useStore } from '../store/store.jsx'
import * as act from '../store/actions.js'
import { finalPrice, money } from '../lib/utils.js'
import { Dialog } from './Dialog.jsx'
import { sizeName } from './ProductCard.jsx'
import ProductImage from './ProductImage.jsx'

export function FreeDelivery({ subtotal }) {
  const { freeFrom } = useStore().db.settings
  if (!(freeFrom > 0)) return null
  const left = freeFrom - subtotal
  return (
    <div className="text-sm">
      <p>{left > 0 ? <>Add <b className="font-medium">{money(left)}</b> more for free delivery.</> : 'Your order gets free delivery.'}</p>
      <div className="mt-2 h-1.5 rounded-full bg-ink/10"><div className="h-1.5 rounded-full bg-green-700 transition-all" style={{ width: `${Math.min(100, (subtotal / freeFrom) * 100)}%` }} /></div>
    </div>
  )
}

export function useSetQty() {
  const { attempt } = useStore()
  const dispatch = useDispatch()
  return (line, qty, message) => attempt(() => dispatch(setBagQty(line, qty)), message)
}

export function Quantity({ line }) {
  const setQty = useSetQty()
  const [busy, setBusy] = useState(false)
  const change = async (qty) => { setBusy(true); await setQty(line, qty); setBusy(false) }
  return (
    <div className="inline-flex items-center rounded-full border border-ink/25">
      <button className="size-9 disabled:opacity-40" aria-label={`One fewer ${line.product.name}`} disabled={busy || line.qty <= 1} onClick={() => change(line.qty - 1)}>−</button>
      <span className="min-w-6 text-center text-sm tabular-nums">{line.qty}</span>
      <button className="size-9 disabled:opacity-40" aria-label={`One more ${line.product.name}`} disabled={busy || line.qty >= act.stockOf(line.product, line.color, line.size)} onClick={() => change(line.qty + 1)}>+</button>
    </div>
  )
}

export default function Bag() {
  const { db, setBagOpen } = useStore()
  const setQty = useSetQty()
  const go = useNavigate()
  const q = act.quote(db)
  const close = () => setBagOpen(false)
  const leave = (to) => { close(); go(to) }
  const count = q.lines.reduce((n, l) => n + l.qty, 0)
  return (
    <Dialog label="Your bag" onClose={close} className="drawer mr-0 ml-auto flex h-dvh max-h-none w-full max-w-md flex-col">
      <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4">
        <h2 className="text-2xl">Your bag ({count})</h2>
        <button onClick={close} aria-label="Close bag" className="rounded-full p-2 hover:bg-mist"><FiX /></button>
      </div>
      {!q.lines.length ? (
        <div className="grid flex-1 place-content-center gap-4 p-6 text-center"><p>Your bag is empty.</p><button className="btn btn-dark" onClick={() => leave('/shop')}>Start shopping</button></div>
      ) : <>
        <div className="bg-beige px-5 py-3"><FreeDelivery subtotal={q.subtotal} /></div>
        <ul className="flex-1 divide-y divide-ink/10 overflow-y-auto px-5">
          {q.lines.map((l) => (
            <li key={l.productId + l.size + l.color} className="flex gap-4 py-4">
              <div className="w-20 shrink-0 self-start rounded-xl bg-mist p-2"><ProductImage product={l.product} color={l.color} /></div>
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex justify-between gap-3"><Link to={`/product/${l.productId}`} onClick={close} className="link">{l.product.name}</Link><span className="whitespace-nowrap">{money(finalPrice(l.product) * l.qty)}</span></div>
                <p className="mb-2 text-ink/65">{l.color}, {sizeName(l.size)}</p>
                <div className="flex items-center gap-3"><Quantity line={l} /><button className="p-2 text-ink/70 hover:text-red-700" onClick={() => setQty(l, 0)} aria-label={`Remove ${l.product.name}`}>Remove</button></div>
              </div>
            </li>
          ))}
        </ul>
        <div className="border-t border-ink/10 p-5">
          <p className="flex justify-between text-lg font-medium"><span>Subtotal</span><span>{money(q.subtotal)}</span></p>
          <p className="mb-4 text-sm text-ink/65">Delivery and coupons are worked out at checkout.</p>
          <div className="grid grid-cols-2 gap-2"><button className="btn btn-light" onClick={() => leave('/cart')}>View bag</button><button className="btn btn-dark" onClick={() => leave('/checkout')}>Check out</button></div>
        </div>
      </>}
    </Dialog>
  )
}
