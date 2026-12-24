import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../../store/store.jsx'
import * as act from '../../store/actions.js'
import { Badge, Bars, Empty, Field, Stats, Submit, Table, useForm } from '../../components/ui.jsx'
import ProductImage from '../../components/ProductImage.jsx'
import Coupons from '../../components/Coupons.jsx'
import { Notifications, Password, Track } from '../Account.jsx'
import ProductForm from './ProductForm.jsx'
import { balance, byDate, downloadCsv, earned, group, isSale, monthly, net } from '../../lib/finance.js'
import { money, offPct, readImage, today, uid } from '../../lib/utils.js'

function useMine() {
  const { db, shop } = useStore()
  return { db, shop, products: db.products.filter((p) => p.sellerId === shop.id), orders: db.orders.filter((o) => o.sellerId === shop.id).sort(byDate) }
}
const stockBadge = (p) => <Badge>{p.stock > 0 ? 'Available' : 'Out of Stock'}</Badge>
const thumb = (p) => <div className="flex items-center gap-3"><div className="w-12 shrink-0 rounded-lg bg-mist p-1"><ProductImage product={p} /></div><span className="min-w-40">{p.name}</span></div>

const NEXT = {
  Pending: [['Accepted', 'Accept'], ['Rejected', 'Reject']], Accepted: [['Processing', 'Mark processing']],
  Processing: [['Shipped', 'Mark shipped']], Shipped: [['Delivered', 'Mark delivered']],
}
export function OrderActions({ order, admin }) {
  const { run, confirm } = useStore()
  const set = (status, label) => run((d) => act.setOrderStatus(d, order.id, status), `Order ${order.id}: ${status.toLowerCase()}.`)
  const acts = [...(NEXT[order.status] || []), ...(admin && !['Delivered', 'Rejected', 'Cancelled'].includes(order.status) ? [['Cancelled', 'Cancel order']] : [])]
  return acts.map(([status, label]) => (
    <button key={status} className={`btn btn-sm ${['Rejected', 'Cancelled'].includes(status) ? 'btn-danger' : 'btn-light'}`}
      onClick={() => (['Rejected', 'Cancelled'].includes(status) ? confirm(`${label} for ${order.id}? The customer will be told and stock is returned.`, () => set(status)) : set(status))}>{label}</button>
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
        <div className={box}><b>Payment</b><br />{order.payment.method}<br /><Badge>{order.payment.status}</Badge>{order.payment.ref && <><br />Reference: {order.payment.ref}</>}<br />Shop: {db.sellers.find((s) => s.id === order.sellerId)?.shopName}</div>
      </div>
      <Table head={['Item', 'Options', 'Qty', 'Price']} rows={order.items.map((i) => ({ key: i.productId + i.size + i.color, cells: [i.name, `${i.color}, ${i.size}`, i.qty, money(i.price * i.qty)] }))} />
      <p className="text-right">Subtotal {money(order.subtotal)} · Discount {money(order.discount)} · Delivery {money(order.delivery)} · <b>Total {money(order.total)}</b></p>
      <p className="text-ink/60">History: {order.history.map((h) => `${h.status} (${h.date})`).join(' → ')}</p>
    </div>
  )
}

const orderHead = ['Order', 'Date', 'Customer', 'Total', 'Payment', 'Status']
const orderCells = (o) => [<Link className="underline" to={`/seller/orders/${o.id}`}>{o.id}</Link>, o.date, o.address.name, money(o.total), <Badge>{o.payment.status}</Badge>, <Badge>{o.status}</Badge>]

export function Overview() {
  const { db, shop, products, orders } = useMine()
  const done = orders.filter((o) => o.status === 'Delivered')
  const low = products.filter((p) => p.stock <= 5)
  return (
    <div className="space-y-6">
      <Stats items={[
        ['Total revenue (delivered orders)', money(done.reduce((s, o) => s + net(o), 0))], ['Total orders', orders.length], ['Total products', products.length],
        ['Pending orders', orders.filter((o) => o.status === 'Pending').length], ['Completed orders', done.length], ['Low stock products', low.length],
      ]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Bars title="Sales by month" data={monthly(orders)} format={money} />
        <Bars title="Best-selling products (units)" data={[...products].sort((a, b) => b.sold - a.sold).slice(0, 5).map((p) => [p.name, p.sold])} />
      </div>
      {low.length > 0 && <div className="card"><h2 className="mb-2 text-lg">Low stock</h2><ul className="text-sm">{low.map((p) => <li key={p.id}>{p.name}: <b>{p.stock}</b> left</li>)}</ul><Link to="/seller/inventory" className="mt-2 inline-block text-sm underline">Manage inventory</Link></div>}
      <div><h2 className="mb-2 text-xl">Recent orders</h2><Table empty="No orders yet" head={orderHead} rows={orders.slice(0, 5).map((o) => ({ key: o.id, cells: orderCells(o) }))} /></div>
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
  const { run, confirm } = useStore()
  return (
    <>
      <Link to="/seller/add-product" className="btn btn-dark mb-4">Add new product</Link>
      <Table empty="You have no products yet" head={['Product', 'Category', 'Price', 'Stock', 'Status', '']} rows={products.map((p) => ({
        key: p.id,
        cells: [thumb(p), `${p.category} / ${p.sub}`, <>{money(p.discountPrice || p.price)}{offPct(p) > 0 && <s className="ml-1 text-ink/40">{money(p.price)}</s>}</>, p.stock, stockBadge(p),
          <span className="flex gap-2"><Link className="btn btn-light btn-sm" to={`/seller/add-product/${p.id}`}>Edit</Link>
            <button className="btn btn-danger btn-sm" onClick={() => confirm(`Delete ${p.name}? This cannot be undone.`, () => run((d) => act.removeProduct(d, p.id), 'Product deleted.'))}>Delete</button></span>],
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
        <thead className="bg-mist"><tr>{['Product', 'SKU', 'Stock', 'Status', '', ''].map((h, i) => <th key={i} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-ink/10">{products.map((p) => <StockLine key={p.id} p={p} />)}</tbody>
      </table>
    </div>
  )
}
function StockLine({ p }) {
  const { run } = useStore()
  const [value, setValue] = useState(String(p.stock))
  const save = () => run((d) => {
    if (value === '' || !Number.isInteger(Number(value)) || Number(value) < 0) throw new Error('Stock must be a whole number, 0 or more.')
    act.saveProduct(d, { id: p.id, stock: Number(value) })
  }, `${p.name} stock saved.`)
  return (
    <tr>
      <td className="px-4 py-3">{thumb(p)}</td><td className="px-4 py-3">{p.sku}</td>
      <td className="px-4 py-3"><span className="flex items-center gap-1">
        <button className="btn btn-light btn-sm" aria-label={`Decrease ${p.name}`} onClick={() => setValue(String(Math.max(0, Number(value) - 1)))}>−</button>
        <input className="input !w-20 text-center" type="number" min="0" aria-label={`Stock for ${p.name}`} value={value} onChange={(e) => setValue(e.target.value)} />
        <button className="btn btn-light btn-sm" aria-label={`Increase ${p.name}`} onClick={() => setValue(String(Number(value) + 1))}>+</button></span></td>
      <td className="px-4 py-3">{stockBadge(p)}</td><td className="px-4 py-3">{p.stock <= 5 && <Badge>Low stock</Badge>}</td>
      <td className="px-4 py-3"><button className="btn btn-dark btn-sm" disabled={String(p.stock) === value} onClick={save}>Save</button></td>
    </tr>
  )
}

export function Orders() {
  const { orders } = useMine()
  const [tab, setTab] = useState('Active')
  const active = ['Pending', 'Accepted', 'Processing', 'Shipped']
  const list = orders.filter((o) => tab === 'All' || (tab === 'Active') === active.includes(o.status))
  return (
    <>
      <div className="mb-4 flex gap-2">{['Active', 'History', 'All'].map((t) => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className="btn btn-light btn-sm aria-pressed:bg-ink aria-pressed:text-white">{t}</button>)}</div>
      <Table empty="No orders here" head={[...orderHead, '']} rows={list.map((o) => ({ key: o.id, cells: [...orderCells(o), <span className="flex flex-wrap gap-2"><OrderActions order={o} /></span>] }))} />
    </>
  )
}

export function OrderDetail({ id }) {
  const { orders } = useMine()
  const order = orders.find((o) => o.id === id)
  if (!order) return <Empty title="Order not found" text="It may belong to another seller."><Link className="btn btn-dark" to="/seller/orders">All orders</Link></Empty>
  return (
    <div className="card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-2xl">Order {order.id}</h2><div className="flex flex-wrap gap-2"><OrderActions order={order} /><Link className="btn btn-light btn-sm" to="/seller/orders">Back to orders</Link></div></div>
      <OrderBody order={order} />
    </div>
  )
}

export function Analytics() {
  const { products, orders } = useMine()
  const sales = orders.filter(isSale)
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Bars title="Sales by month" data={monthly(orders)} format={money} />
      <Bars title="Sales by category" data={group(sales.flatMap((o) => o.items.map((i) => ({ ...i, cat: products.find((p) => p.id === i.productId)?.category || 'Other' }))), (i) => i.cat, (i) => i.price * i.qty)} format={money} />
      <Bars title="Top products (units sold)" data={[...products].sort((a, b) => b.sold - a.sold).slice(0, 6).map((p) => [p.name, p.sold])} />
      <Bars title="Orders by status" data={group(orders, (o) => o.status, () => 1)} />
    </div>
  )
}

export function Revenue() {
  const { db, shop, orders } = useMine()
  const rate = db.settings.commission
  const months = [...new Set(orders.filter(isSale).map((o) => o.date.slice(0, 7)))].sort()
  const rows = months.map((m) => {
    const list = orders.filter((o) => isSale(o) && o.date.startsWith(m))
    const sales = list.reduce((s, o) => s + net(o), 0)
    return [m, list.length, sales, Math.round((sales * rate) / 100), Math.round(sales * (1 - rate / 100))]
  })
  const total = rows.reduce((t, r) => t.map((x, i) => (i < 1 ? 'Total' : x + r[i])), ['', 0, 0, 0, 0])
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3"><p className="text-sm text-ink/70">Marketplace commission is {rate}% of each sale. Accepted, shipped and delivered orders are included.</p>
        <button className="btn btn-light btn-sm" onClick={() => downloadCsv(`revenue-${shop.shopName}.csv`, [['Month', 'Orders', 'Sales', 'Commission', 'You receive'], ...rows])}>Download CSV</button></div>
      <Table empty="No sales yet" head={['Month', 'Orders', 'Sales', `Commission (${rate}%)`, 'You receive']} rows={[...rows, ...(rows.length ? [total] : [])].map((r) => ({ key: r[0], cells: [r[0], r[1], money(r[2]), money(r[3]), money(r[4])] }))} />
    </>
  )
}

function DiscountLine({ p }) {
  const { run } = useStore()
  const [pct, setPct] = useState('')
  const apply = () => run((d) => {
    const n = Number(pct)
    if (!Number.isInteger(n) || n < 1 || n > 90) throw new Error('Enter a whole percent from 1 to 90.')
    act.saveProduct(d, { id: p.id, discountPrice: Math.round(p.price * (1 - n / 100)) })
  }, 'Discount applied.')
  const cells = [
    thumb(p), money(p.price), offPct(p) > 0 ? <>{money(p.discountPrice)} <Badge>{`${offPct(p)}% off`}</Badge></> : 'None',
    <span className="flex gap-1">
      <input className="input !w-20" type="number" min="1" max="90" placeholder="%" aria-label={`Percent off ${p.name}`} value={pct} onChange={(e) => setPct(e.target.value)} />
      <button className="btn btn-dark btn-sm" onClick={apply}>Apply</button>
      {offPct(p) > 0 && <button className="btn btn-light btn-sm" onClick={() => run((d) => act.saveProduct(d, { id: p.id, discountPrice: 0 }), 'Discount removed.')}>Remove</button>}
    </span>,
    <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={p.flash} onChange={() => run((d) => act.saveProduct(d, { id: p.id, flash: !p.flash }))} /> Flash sale</label>,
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
  const { orders } = useMine()
  return <Table empty="No payments yet" head={['Order', 'Date', 'Method', 'Reference', 'Amount', 'Status']} rows={orders.map((o) => ({ key: o.id, cells: [o.id, o.date, o.payment.method, o.payment.ref || '—', money(o.total), <Badge>{o.payment.status}</Badge>] }))} />
}

export function Payout() {
  const { db, shop, run } = useStore()
  const { orders } = useMine()
  const bal = balance(db, shop.id)
  const mine = db.payouts.filter((p) => p.sellerId === shop.id)
  const b = shop.bank
  const form = useForm({ bankName: b.bankName, holder: b.holder, account: '', esewa: b.esewa, khalti: b.khalti, mobile: b.mobile }, {
    bankName: 'required', holder: 'required',
    account: (v) => (!v || /^\d{8,20}$/.test(v) ? '' : 'Enter 8 to 20 digits, or leave blank to keep the saved account.'),
    esewa: (v) => (!v || /^9[678]\d{8}$/.test(v) ? '' : 'Enter a valid mobile number.'), khalti: (v) => (!v || /^9[678]\d{8}$/.test(v) ? '' : 'Enter a valid mobile number.'),
  })
  const save = (v) => run((d) => { const s = d.sellers.find((x) => x.id === shop.id); s.bank = { ...s.bank, bankName: v.bankName, holder: v.holder, esewa: v.esewa, khalti: v.khalti, mobile: v.mobile, accountLast4: v.account ? v.account.slice(-4) : s.bank.accountLast4 } }, 'Payout details saved.')
  const request = () => run((d) => {
    const amount = balance(d, shop.id)
    if (amount <= 0) throw new Error('You have no balance to withdraw yet.')
    d.payouts.unshift({ id: uid('po'), sellerId: shop.id, amount, status: 'Requested', date: today() })
    act.notify(d, 'admin', `Payout request of ${money(amount)} from ${shop.shopName}.`)
  }, 'Payout requested.')
  return (
    <div className="space-y-6">
      <Stats items={[['Available to withdraw', money(bal)], ['Earned after commission', money(earned(db, orders))], ['Payouts so far', money(mine.filter((p) => p.status === 'Paid').reduce((s, p) => s + p.amount, 0))]]} />
      <button className="btn btn-dark" disabled={bal <= 0} onClick={request}>Request payout of {money(bal)}</button>
      <Table empty="No payout requests yet" head={['Date', 'Amount', 'Status']} rows={mine.map((p) => ({ key: p.id, cells: [p.date, money(p.amount), <Badge>{p.status}</Badge>] }))} />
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
  const { shop, run, toast } = useStore()
  const [logo, setLogo] = useState(shop.logo)
  const form = useForm({ shopName: shop.shopName, address: shop.address, description: shop.description }, { shopName: 'required', address: 'required', description: 'required' })
  const pick = async (e) => { try { setLogo(await readImage(e.target.files[0], 300)) } catch (err) { toast(err.message, true) } }
  return (
    <form noValidate onSubmit={form.submit((v) => run((d) => { Object.assign(d.sellers.find((s) => s.id === shop.id), { ...v, logo }) }, 'Store profile saved.'))} className="card max-w-xl space-y-3">
      {logo && <img src={logo} alt="Shop logo" className="h-20 rounded-xl" />}
      <label className="block text-sm font-medium">Shop logo<input type="file" accept="image/*" className="input mt-1" onChange={pick} /></label>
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
