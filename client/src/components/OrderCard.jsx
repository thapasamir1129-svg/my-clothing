import { Link } from 'react-router-dom'
import { STEPS } from '../features/orders/orders.js'
import { exactMoney, money, niceDate } from '../lib/utils.js'
import { sizeName } from './ProductCard.jsx'
import PayNow from './PayNow.jsx'
import QrPay from './QrPay.jsx'
import { Badge } from './ui.jsx'

export function Track({ order }) {
  const at = STEPS.indexOf(order.status)
  if (at < 0) return <p><Badge>{order.status}</Badge></p>
  return (
    <ol className="grid grid-cols-5 gap-1 text-center text-[11px] sm:text-xs">
      {STEPS.map((s, i) => (
        <li key={s}><div className={`mb-1 h-1.5 rounded-full ${i <= at ? 'bg-ink' : 'bg-ink/10'}`} />{s}<br /><span className="text-ink/65">{((h) => h && niceDate(h.date).replace(/ \d{4}$/, ''))(order.history.find((h) => h.status === s))}</span></li>
      ))}
    </ol>
  )
}

// One order as the buyer sees it: a section for each shop, because each shop sends its own parcel.
// actions: optional buttons for a shop's part. phone: the mobile number a guest gave, needed to pay. onChange gets the order after a QR payment was sent.
export default function OrderCard({ order, actions, phone, hidePay, onChange }) {
  const mixed = order.parts.some((p) => p.qr)
  return (
    <article className="card" aria-label={`Order ${order.id}`}>
      <div className="flex flex-wrap justify-between gap-2"><h2 className="text-lg">{order.id}</h2><span className="text-sm">{niceDate(order.date)} · {money(order.total)} · <Badge>{order.payment.status}</Badge></span></div>
      {order.payment.canPay && !hidePay && <PayNow order={order} phone={phone} />}
      {order.parts.map((p) => (
        <section key={p.id} className="mt-4 border-t border-ink/10 pt-4">
          <h3 className="mb-2 text-sm font-medium">{p.shopSlug ? <>Sold by <Link className="link" to={`/shop?shop=${p.shopSlug}`}>{p.shop}</Link></> : p.shop}</h3>
          <ul className="mb-3 text-sm">{p.items.map((i) => <li key={i.sku + i.size + i.color}>{i.qty} × <Link to={`/product/${i.productId}`} className="link">{i.name}</Link>, {i.color}, {sizeName(i.size)}</li>)}</ul>
          {p.qr && !['Cancelled', 'Rejected'].includes(p.status) && <QrPay key={p.id + p.qr.status} order={order} part={p} phone={phone} onChange={onChange} />}
          {mixed && !p.qr && p.payment === 'Pay on delivery' && <p className="mb-3 rounded-xl bg-beige p-3 text-sm">This shop has no payment QR. Pay {exactMoney(p.due)} in cash when the parcel arrives.</p>}
          <Track order={p} />
          {p.cancelReason && <p className="mt-2 text-sm text-ink/70">{p.cancelReason}</p>}
          {p.request && <p className="mt-2 text-sm">{p.request.type} request: <Badge>{p.request.status}</Badge> {p.request.note}</p>}
          {actions && <div className="mt-3 flex flex-wrap gap-2">{actions(p)}</div>}
        </section>
      ))}
      <p className="mt-4 border-t border-ink/10 pt-3 text-right text-sm">Subtotal {money(order.subtotal)}{order.discount > 0 && ` · Discount ${money(order.discount)}`} · Delivery {order.delivery ? money(order.delivery) : 'free'} · <b>Total {money(order.total)}</b></p>
    </article>
  )
}
