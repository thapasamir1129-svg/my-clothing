import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api/client.js'
import { useCatalogActions } from '../../features/catalog/useCatalogActions.js'
import { useStore } from '../../store/store.jsx'
import * as act from '../../store/actions.js'
import Waiting from '../../components/Waiting.jsx'
import { useApi } from '../../lib/useApi.js'
import { day, label, lastMonths, monthName, toOrder } from '../../features/orders/orders.js'
import { Badge, Bars, Empty, Field, Pager, Stats, Submit, Table, useForm } from '../../components/ui.jsx'
import ProductImage from '../../components/ProductImage.jsx'
import Coupons from '../../components/Coupons.jsx'
import { Notifications, Password, Track } from '../Account.jsx'
import ProductForm from './ProductForm.jsx'
import { downloadCsv } from '../../lib/finance.js'
import { money, niceDate, offPct, today, uid } from '../../lib/utils.js'

function useMine() {
  const { db, shop } = useStore()
  return { products: db.products.filter((p) => p.sellerId === shop.id) }
}
const stockBadge = (p) => <Badge>{p.stock > 0 ? 'Available' : 'Out of Stock'}</Badge>
const thumb = (p) => <div className="flex items-center gap-3"><div className="w-12 shrink-0 rounded-lg bg-mist p-1"><ProductImage product={p} /></div><span className="min-w-40">{p.name}</span></div>

const rupees = (paisa) => money(paisa / 100)
const STEP = { accepted: 'Accept', rejected: 'Reject', processing: 'Mark processing', shipped: 'Mark shipped', delivered: 'Mark delivered' }

// The server says which steps are allowed next.
function OrderActions({ order, from }) {
  const { attempt, confirm } = useStore()
  const [busy, setBusy] = useState(false)
  const set = async (status) => {
    setBusy(true)
    await attempt(() => api.put(`/seller/orders/${order.id}/status`, { status }), `Order ${order.id}: ${status}.`)
    setBusy(false)
    from.reload() // also after a failure, because the order may have changed somewhere else
  }
  return order.steps.map((s) => (
    <button key={s} disabled={busy || from.reloading} className={`btn btn-sm ${s === 'rejected' ? 'btn-danger' : 'btn-light'}`}
      onClick={() => (s === 'rejected' ? confirm(`Reject ${order.id}? The items go back into your stock.`, () => set(s)) : set(s))}>{STEP[s]}</button>
  ))
}

export function OrderBody({ order }) {
  const { db } = useStore()
  const buyer = db.users.find((u) => u.id === order.customerId)
  const a = order.address
  const box = 'rounded-xl bg-mist p-3'
  return (
    <div className="space-y-4 text-sm">
      <Track order={order} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={box}><b>Customer</b><br />{a.name}<br />{a.phone}<br />{a.email || buyer?.email}<br />{a.line}, {a.city}, {a.district}</div>
        <div className={box}><b>Payment</b><br />{order.payment.method}<br /><Badge>{order.payment.status}</Badge>{order.payment.ref && <><br />Reference: {order.payment.ref}</>}{order.sellerId && <><br />Shop: {db.sellers.find((s) => s.id === order.sellerId)?.shopName}</>}</div>
      </div>
      <Table head={['Item', 'Options', 'Qty', 'Price']} rows={order.items.map((i) => ({ key: i.productId + i.size + i.color, cells: [i.name, `${i.color}, ${i.size}`, i.qty, money(i.price * i.qty)] }))} />
      <p className="text-right">Subtotal {money(order.subtotal)} · Discount {money(order.discount)} {order.delivery !== undefined && <>· Delivery {money(order.delivery)} </>}· <b>Total {money(order.total)}</b></p>
      <p className="text-ink/60">History: {order.history.map((h) => `${h.status} (${niceDate(h.date)})`).join(' → ')}</p>
    </div>
  )
}

const orderHead = ['Order', 'Date', 'Customer', 'Total', 'Payment', 'Status']
const orderCells = (o) => [<Link className="underline" to={`/seller/orders/${o.id}`}>{o.id}</Link>, niceDate(o.date), o.address.name, money(o.total), <Badge>{o.payment.status}</Badge>, <Badge>{o.status}</Badge>]

export function Overview() {
  const { products } = useMine()
  const stats = useApi('/seller/stats')
  const recent = useApi('/seller/orders', { limit: 5 })
  if (!stats.data || !recent.data) return <Waiting on={stats.data ? recent : stats} title="Your overview could not be loaded" />
  const { statuses, delivered, months, top } = stats.data
  const low = products.filter((p) => p.stock <= 5)
  return (
    <div className="space-y-6">
      <Stats items={[
        ['Total sales (delivered orders)', rupees(delivered.sales)], ['Total orders', Object.values(statuses).reduce((a, b) => a + b, 0)], ['Total products', products.length],
        ['Pending orders', statuses.pending || 0], ['Completed orders', statuses.delivered || 0], ['Low stock products', low.length],
      ]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Bars title="Sales in the last 6 months" data={lastMonths(months)} format={money} />
        <Bars title="Best-selling products (units)" data={top.slice(0, 5).map((p) => [p.name, p.units])} />
      </div>
      {low.length > 0 && <div className="card"><h2 className="mb-2 text-lg">Low stock</h2><ul className="text-sm">{low.map((p) => <li key={p.id}>{p.name}: <b>{p.stock}</b> left</li>)}</ul><Link to="/seller/inventory" className="mt-2 inline-block text-sm underline">Manage inventory</Link></div>}
      <div><h2 className="mb-2 text-xl">Recent orders</h2><Table empty="No orders yet" head={orderHead} rows={recent.data.map(toOrder).map((o) => ({ key: o.id, cells: orderCells(o) }))} /></div>
    </div>
  )
}

export function AddProduct({ id }) {
  const { products } = useMine()
  const go = useNavigate()
  const product = id ? products.find((p) => p.id === id) : null
  if (id && !product) return <Empty title="Product not found" text="You can only edit your own products."><Link className="btn btn-dark" to="/seller/products">My products</Link></Empty>
  return <ProductForm key={id || 'new'} product={product} onDone={() => go('/seller/products')} />
}

export function Products() {
  const { products } = useMine()
  const { confirm } = useStore()
  const { removeProduct } = useCatalogActions()
  return (
    <>
      <Link to="/seller/add-product" className="btn btn-dark mb-4">Add new product</Link>
      <Table empty="You have no products yet" head={['Product', 'Category', 'Price', 'Stock', 'Status', '']} rows={products.map((p) => ({
        key: p.id,
        cells: [thumb(p), `${p.category} / ${p.sub}`, <>{money(p.discountPrice || p.price)}{offPct(p) > 0 && <s className="ml-1 text-ink/40">{money(p.price)}</s>}</>, p.stock, p.active ? stockBadge(p) : <Badge>Hidden</Badge>,
          <span className="flex gap-2"><Link className="btn btn-light btn-sm" to={`/seller/add-product/${p.id}`}>Edit</Link>
            <button className="btn btn-danger btn-sm" onClick={() => confirm(`Delete ${p.name}? This cannot be undone.`, () => removeProduct(p.id))}>Delete</button></span>],
      }))} />
    </>
  )
}

export function Inventory() {
  const { products } = useMine()
  if (!products.length) return <Empty title="No products to manage" />
  return <InventoryTable products={products} />
}
function InventoryTable({ products }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-ink/10">
      <table className="w-full text-left text-sm">
        <thead className="bg-mist"><tr>{['Product', 'Stock for each colour and size', 'Total', ''].map((h, i) => <th key={i} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-ink/10">{products.map((p) => <StockLine key={p.id + p.variants.map((v) => v.id + v.stock)} p={p} />)}</tbody>
      </table>
    </div>
  )
}
function StockLine({ p }) {
  const { toast } = useStore()
  const { send } = useCatalogActions()
  const [values, setValues] = useState(() => Object.fromEntries(p.variants.map((v) => [v.id, String(v.stock)])))
  const [busy, setBusy] = useState(false)
  const changed = p.variants.filter((v) => values[v.id] !== String(v.stock))
  const save = async () => {
    if (changed.some((v) => !/^\d+$/.test(values[v.id]))) return toast('Stock must be a whole number, 0 or more.', true)
    setBusy(true)
    await send(() => api.put(`/seller/products/${p.id}/stock`, { variants: changed.map((v) => ({ id: v.id, stock: Number(values[v.id]) })) }), `${p.name} stock saved.`)
    setBusy(false)
  }
  return (
    <tr className="align-top">
      <td className="px-4 py-3">{thumb(p)}</td>
      <td className="px-4 py-3"><div className="flex flex-wrap gap-2">{p.variants.map((v) => (
        <label key={v.id} className="text-xs">{v.color}, {v.size}
          <input className="input mt-0.5 block !w-24 text-center" type="number" min="0" aria-label={`Stock for ${p.name}, ${v.color}, ${v.size}`} value={values[v.id]} onChange={(e) => setValues({ ...values, [v.id]: e.target.value })} /></label>
      ))}</div></td>
      <td className="px-4 py-3">{p.stock} {p.stock <= 5 && <Badge>{p.stock ? 'Low stock' : 'Out of Stock'}</Badge>}</td>
      <td className="px-4 py-3"><button className="btn btn-dark btn-sm" disabled={!changed.length || busy} onClick={save}>Save</button></td>
    </tr>
  )
}

// One page of this shop's orders, newest first.
function useOrders(show) {
  const [at, setAt] = useState({ show, page: 1 })
  const page = at.show === show ? at.page : 1 // another tab starts at page 1
  const found = useApi('/seller/orders', { show, page })
  return { ...found, orders: found.data?.map(toOrder), pager: <Pager page={page} totalPages={found.totalPages} onPage={(n) => setAt({ show, page: n })} /> }
}

export function Orders() {
  const [tab, setTab] = useState('active')
  const found = useOrders(tab)
  return (
    <>
      <div className="mb-4 flex gap-2">{['active', 'history', 'all'].map((t) => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className="btn btn-light btn-sm aria-pressed:bg-ink aria-pressed:text-white">{label(t)}</button>)}</div>
      {!found.orders ? <Waiting on={found} title="Your orders could not be loaded" /> : (
        <div className={found.loading ? 'opacity-60' : ''}>
          <Table empty="No orders here" head={[...orderHead, '']} rows={found.orders.map((o) => ({ key: o.id, cells: [...orderCells(o), <span className="flex flex-wrap gap-2"><OrderActions order={o} from={found} /></span>] }))} />
          {found.pager}
        </div>
      )}
    </>
  )
}

export function OrderDetail({ id }) {
  const found = useApi(`/seller/orders/${encodeURIComponent(id)}`)
  if (!found.data && ![404, 422].includes(found.error?.status)) return <Waiting on={found} title="This order could not be loaded" />
  if (!found.data) return <Empty title="Order not found" text="It may belong to another seller."><Link className="btn btn-dark" to="/seller/orders">All orders</Link></Empty>
  const order = toOrder(found.data)
  return (
    <div className="card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-2xl">Order {order.id}</h2><div className="flex flex-wrap gap-2"><OrderActions order={order} from={found} /><Link className="btn btn-light btn-sm" to="/seller/orders">Back to orders</Link></div></div>
      <OrderBody order={order} />
      <p className="mt-3 rounded-xl bg-mist p-3 text-sm">Marketplace commission {money(order.commission)} · You receive <b>{money(order.net)}</b></p>
    </div>
  )
}

export function Analytics() {
  const stats = useApi('/seller/stats')
  if (!stats.data) return <Waiting on={stats} title="Your analytics could not be loaded" />
  const { months, categories, top, statuses } = stats.data
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Bars title="Sales in the last 12 months" data={lastMonths(months, 12)} format={money} />
      <Bars title="Sales by category" data={categories.map((c) => [c.name, c.sales / 100])} format={money} />
      <Bars title="Top products (units sold)" data={top.map((p) => [p.name, p.units])} />
      <Bars title="Orders by status" data={Object.entries(statuses).map(([s, n]) => [label(s), n]).sort((a, b) => b[1] - a[1])} />
    </div>
  )
}

export function Revenue() {
  const { shop } = useStore()
  const stats = useApi('/seller/stats')
  if (!stats.data) return <Waiting on={stats} title="Your revenue could not be loaded" />
  const { months, commissionRate } = stats.data
  const sum = (key) => months.reduce((total, m) => total + m[key], 0)
  const total = { month: 'Total', orders: sum('orders'), sales: sum('sales'), commission: sum('commission'), net: sum('net') }
  const csv = months.map((m) => [m.month, m.orders, ...[m.sales, m.commission, m.net].map((n) => (n / 100).toFixed(2))])
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3"><p className="text-sm text-ink/70">Your commission rate is {commissionRate}%. Orders count once you accept them. Rejected and cancelled orders do not.</p>
        <button className="btn btn-light btn-sm" disabled={!months.length} onClick={() => downloadCsv(`revenue-${shop.shopName}.csv`, [['Month', 'Orders', 'Sales', 'Commission', 'You receive'], ...csv])}>Download CSV</button></div>
      <Table empty="No sales yet" head={['Month', 'Orders', 'Sales', 'Commission', 'You receive']} rows={(months.length ? [...months, total] : []).map((m) => ({ key: m.month, cells: [m === total ? <b>Total</b> : monthName(m.month), m.orders, rupees(m.sales), rupees(m.commission), rupees(m.net)] }))} />
    </>
  )
}

function DiscountLine({ p }) {
  const { toast } = useStore()
  const { saveProduct } = useCatalogActions()
  const [pct, setPct] = useState('')
  const apply = () => {
    const n = Number(pct)
    if (!Number.isInteger(n) || n < 1 || n > 90) return toast('Enter a whole percent from 1 to 90.', true)
    saveProduct(p.id, { discountPrice: Math.round(p.price * (1 - n / 100)) * 100 }, 'Discount applied.')
  }
  const cells = [
    thumb(p), money(p.price), offPct(p) > 0 ? <>{money(p.discountPrice)} <Badge>{`${offPct(p)}% off`}</Badge></> : 'None',
    <span className="flex gap-1">
      <input className="input !w-20" type="number" min="1" max="90" placeholder="%" aria-label={`Percent off ${p.name}`} value={pct} onChange={(e) => setPct(e.target.value)} />
      <button className="btn btn-dark btn-sm" onClick={apply}>Apply</button>
      {offPct(p) > 0 && <button className="btn btn-light btn-sm" onClick={() => saveProduct(p.id, { discountPrice: null }, 'Discount removed.')}>Remove</button>}
    </span>,
    <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={p.flash} onChange={() => saveProduct(p.id, { flash: !p.flash }, 'Flash sale updated.')} /> Flash sale</label>,
  ]
  return <tr>{cells.map((c, i) => <td key={i} className="px-4 py-3">{c}</td>)}</tr>
}

export function Discounts() {
  const { products } = useMine()
  if (!products.length) return <Empty title="No products yet" />
  return (
    <div className="overflow-x-auto rounded-2xl border border-ink/10">
      <table className="w-full text-left text-sm">
        <thead className="bg-mist"><tr>{['Product', 'Price', 'Offer', 'Set discount', 'Flash'].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-ink/10">{products.map((p) => <DiscountLine key={p.id} p={p} />)}</tbody>
      </table>
    </div>
  )
}

export const CouponsPage = () => <Coupons sellerId={useStore().shop.id} />

export function Reviews() {
  const { db, run, toast } = useStore()
  const { products } = useMine()
  const ids = new Set(products.map((p) => p.id))
  const reviews = db.reviews.filter((r) => ids.has(r.productId))
  const qs = db.questions.filter((q) => ids.has(q.productId))
  const [text, setText] = useState({})
  const name = (id) => products.find((p) => p.id === id)?.name
  const send = (kind, id) => {
    const t = (text[id] || '').trim()
    if (!t) return toast('Write a reply first.', true)
    run((d) => {
      const own = new Set(d.products.filter((p) => p.sellerId === act.myShop(d).id).map((p) => p.id))
      if (kind === 'review') { const r = d.reviews.find((x) => x.id === id); if (!own.has(r.productId)) throw new Error('Not your product.'); r.reply = t }
      else { const q = d.questions.find((x) => x.id === id); if (!own.has(q.productId)) throw new Error('Not your product.'); q.answer = t }
    }, 'Reply posted.')
    setText({ ...text, [id]: '' })
  }
  const box = (kind, x) => (
    <div className="mt-2 flex gap-2"><input className="input" placeholder="Write a reply" aria-label="Reply" value={text[x.id] || ''} onChange={(e) => setText({ ...text, [x.id]: e.target.value })} /><button className="btn btn-dark btn-sm" onClick={() => send(kind, x.id)}>Reply</button></div>
  )
  return (
    <div className="space-y-6">
      <section><h2 className="mb-2 text-xl">Reviews</h2>{!reviews.length ? <Empty title="No reviews yet" /> : <div className="space-y-3">{reviews.map((r) => (
        <article key={r.id} className="card text-sm"><p><b>{name(r.productId)}</b> · {'★'.repeat(r.rating)} · {r.name} · {r.date}</p><p className="mt-1">{r.text}</p>{r.reply ? <p className="mt-2 rounded-lg bg-mist p-2">Your reply: {r.reply}</p> : box('review', r)}</article>))}</div>}</section>
      <section><h2 className="mb-2 text-xl">Customer questions</h2>{!qs.length ? <Empty title="No questions yet" /> : <div className="space-y-3">{qs.map((q) => (
        <article key={q.id} className="card text-sm"><p><b>{name(q.productId)}</b> · {q.name} asks: {q.text}</p>{q.answer ? <p className="mt-2 rounded-lg bg-mist p-2">Your answer: {q.answer}</p> : box('question', q)}</article>))}</div>}</section>
    </div>
  )
}

export function Payments() {
  const found = useOrders('all')
  if (!found.orders) return <Waiting on={found} title="Your payments could not be loaded" />
  return (
    <>
      <Table empty="No payments yet" head={['Order', 'Date', 'Method', 'Reference', 'Amount', 'Status']} rows={found.orders.map((o) => ({ key: o.id, cells: [o.id, niceDate(o.date), o.payment.method, o.payment.ref || '—', money(o.total), <Badge>{o.payment.status}</Badge>] }))} />
      {found.pager}
    </>
  )
}

export function Payout() {
  const { shop, attempt } = useStore()
  const [busy, setBusy] = useState(false)
  const earnings = useApi('/seller/earnings')
  const b = shop.bank
  const form = useForm({ bankName: b.bankName, holder: b.holder, account: '', esewa: b.esewa, khalti: b.khalti, mobile: b.mobile }, {
    bankName: 'required', holder: 'required',
    account: (v) => (!v || /^\d{8,20}$/.test(v) ? '' : 'Enter 8 to 20 digits, or leave blank to keep the saved account.'),
    esewa: (v) => (!v || /^9[678]\d{8}$/.test(v) ? '' : 'Enter a valid mobile number.'), khalti: (v) => (!v || /^9[678]\d{8}$/.test(v) ? '' : 'Enter a valid mobile number.'),
  })
  const { send } = useCatalogActions()
  const save = ({ account, ...bank }) => send(() => api.patch('/seller/shop', { bank: { ...bank, ...(account && { account }) } }), 'Payout details saved.', form)
  const request = async () => {
    setBusy(true)
    await attempt(() => api.post('/seller/payouts'), 'Payout requested.')
    setBusy(false)
    earnings.reload()
  }
  if (!earnings.data) return <Waiting on={earnings} title="Your earnings could not be loaded" />
  const { available, waiting, earned, paid, payouts } = earnings.data
  return (
    <div className="space-y-6">
      <Stats items={[['Available to withdraw', rupees(available)], ['Waiting (7 days after delivery)', rupees(waiting)], ['Earned after commission', rupees(earned)], ['Paid out so far', rupees(paid)]]} />
      <button className="btn btn-dark" disabled={!available || busy || earnings.reloading} onClick={request}>Request payout of {rupees(available)}</button>
      <Table empty="No payout requests yet" head={['Date', 'Sales covered', 'Amount', 'Reference', 'Status']} rows={payouts.map((p) => ({ key: p.id, cells: [niceDate(day(p.createdAt)), p.orders, rupees(p.amount), p.reference || '—', <Badge>{label(p.status)}</Badge>] }))} />
      <form noValidate onSubmit={form.submit(save)} className="card grid gap-3 sm:grid-cols-2">
        <h2 className="text-xl sm:col-span-2">Payout details</h2>
        <Field form={form} name="bankName" label="Bank name" /><Field form={form} name="holder" label="Account holder" />
        <Field form={form} name="account" label={`New account number (saved: ending ${b.accountLast4})`} inputMode="numeric" className="sm:col-span-2" />
        <Field form={form} name="esewa" label="eSewa number" /><Field form={form} name="khalti" label="Khalti number" />
        <Field form={form} name="mobile" label="Mobile banking details" className="sm:col-span-2" />
        <div className="sm:col-span-2"><Submit form={form}>Save payout details</Submit></div>
      </form>
    </div>
  )
}

export function StoreProfile() {
  const { shop } = useStore()
  const { send } = useCatalogActions()
  const form = useForm({ shopName: shop.shopName, address: shop.address, description: shop.description }, { shopName: 'required', address: 'required', description: 'required' })
  return (
    <form noValidate onSubmit={form.submit((v) => send(() => api.patch('/seller/shop', v), 'Store profile saved.', form))} className="card max-w-xl space-y-3">
      <Field form={form} name="shopName" label="Shop name" /><Field form={form} name="address" label="Shop address" /><Field form={form} name="description" label="About your shop" rows={4} />
      <p className="text-xs text-ink/60">PAN {shop.pan} · Business type {shop.type}. Contact support to change these.</p>
      <Submit form={form}>Save profile</Submit>
    </form>
  )
}

export function Support() {
  const { db, user, shop, run } = useStore()
  const blank = { subject: '', text: '' }
  const form = useForm(blank, { subject: 'required', text: 'required' })
  const mine = db.complaints.filter((t) => t.userId === user.id)
  const send = (v) => { run((d) => { d.complaints.unshift({ id: uid('t'), from: shop.shopName, email: user.email, userId: user.id, subject: v.subject, text: v.text, status: 'Open', reply: '', date: today() }); act.notify(d, 'admin', `Seller message: ${v.subject}`) }, 'Message sent to the marketplace team.'); form.setValues(blank) }
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <form noValidate onSubmit={form.submit(send)} className="card space-y-3"><h2 className="text-xl">Contact the marketplace team</h2><Field form={form} name="subject" label="Subject" /><Field form={form} name="text" label="Message" rows={4} /><Submit form={form}>Send message</Submit></form>
      <div className="space-y-3">{!mine.length && <Empty title="No messages yet" />}{mine.map((t) => <article key={t.id} className="card text-sm"><p><b>{t.subject}</b> <Badge>{t.status}</Badge></p><p className="mt-1">{t.text}</p>{t.reply && <p className="mt-2 rounded-lg bg-mist p-2">Reply: {t.reply}</p>}</article>)}</div>
    </div>
  )
}

export { Notifications, Password }
