import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAccounts } from '../../features/admin/useAccounts.js'
import { api } from '../../api/client.js'
import { useCatalogActions } from '../../features/catalog/useCatalogActions.js'
import { useStore } from '../../store/store.jsx'
import * as act from '../../store/actions.js'
import { Badge, Bars, Empty, Field, Modal, Stats, Submit, Table, useForm } from '../../components/ui.jsx'
import ProductImage from '../../components/ProductImage.jsx'
import Coupons from '../../components/Coupons.jsx'
import ProductForm from '../seller/ProductForm.jsx'
import { OrderBody } from '../seller/Sections.jsx'
import { byDate, downloadCsv, group, isSale, monthly, net } from '../../lib/finance.js'
import { money, uid } from '../../lib/utils.js'
import { PAYMENT_METHODS } from '../../data/seed.js'

// The order pages below still use the demo orders. They move to the server in Phase 8.
const NEXT = {
  Pending: [['Accepted', 'Accept'], ['Rejected', 'Reject']], Accepted: [['Processing', 'Mark processing']],
  Processing: [['Shipped', 'Mark shipped']], Shipped: [['Delivered', 'Mark delivered']],
}
function OrderActions({ order, admin }) {
  const { run, confirm } = useStore()
  const set = (status, label) => run((d) => act.setOrderStatus(d, order.id, status), `Order ${order.id}: ${status.toLowerCase()}.`)
  const acts = [...(NEXT[order.status] || []), ...(admin && !['Delivered', 'Rejected', 'Cancelled'].includes(order.status) ? [['Cancelled', 'Cancel order']] : [])]
  return acts.map(([status, label]) => (
    <button key={status} className={`btn btn-sm ${['Rejected', 'Cancelled'].includes(status) ? 'btn-danger' : 'btn-light'}`}
      onClick={() => (['Rejected', 'Cancelled'].includes(status) ? confirm(`${label} for ${order.id}? The customer will be told and stock is returned.`, () => set(status)) : set(status))}>{label}</button>
  ))
}

const shopOf = (db, id) => db.sellers.find((s) => s.id === id)
const sales = (db) => db.orders.filter(isSale)

export function Overview() {
  const { db } = useStore()
  const live = sales(db)
  const delivered = db.orders.filter((o) => o.status === 'Delivered')
  const todo = [
    [db.sellers.filter((s) => s.status === 'Pending').length, 'seller applications waiting', 'applications'],
    [db.orders.filter((o) => o.payment.status === 'Awaiting verification').length, 'payments to verify', 'payments'],
    [db.payouts.filter((p) => p.status === 'Requested').length, 'payout requests', 'payments'],
    [db.refunds.filter((r) => r.status === 'Requested').length, 'return or refund requests', 'refunds'],
    [db.complaints.filter((c) => c.status === 'Open').length, 'open complaints', 'complaints'],
  ].filter(([n]) => n > 0)
  return (
    <div className="space-y-6">
      <Stats items={[
        ['Total sales', money(live.reduce((s, o) => s + net(o), 0))], ['Total revenue (commission)', money(delivered.reduce((s, o) => s + (net(o) * db.settings.commission) / 100, 0))],
        ['Total customers', db.users.filter((u) => u.role === 'customer').length], ['Total sellers', db.sellers.filter((s) => s.status === 'Approved').length],
        ['Total products', db.products.length], ['Total orders', db.orders.length],
      ]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card"><h2 className="mb-2 text-lg">Needs attention</h2>
          {!todo.length ? <p className="text-sm text-ink/60">Nothing is waiting.</p> : <ul className="space-y-1 text-sm">{todo.map(([n, label, to]) => <li key={label}><Link className="underline" to={`/admin/${to}`}><b>{n}</b> {label}</Link></li>)}</ul>}</div>
        <Bars title="Sales by month" data={monthly(db.orders)} format={money} />
      </div>
      <div><h2 className="mb-2 text-xl">Recent orders</h2>
        <Table empty="No orders yet" head={['Order', 'Date', 'Shop', 'Total', 'Status']} rows={[...db.orders].sort(byDate).slice(0, 5).map((o) => ({ key: o.id, cells: [o.id, o.date, shopOf(db, o.sellerId)?.shopName, money(o.total), <Badge>{o.status}</Badge>] }))} /></div>
    </div>
  )
}

export function SellerDetails({ s }) {
  const { owner } = s
  const rows = [['Owner', owner?.name], ['Email', owner?.email], ['Mobile', owner?.phone], ['Shop', s.shopName], ['Address', s.address], ['Business type', s.type], ['PAN', s.pan],
    ['Bank', `${s.bank.bankName || '—'}, ${s.bank.holder || '—'}, account ending ${s.bank.accountLast4 || '—'}`], ['eSewa', s.bank.esewa || '—'], ['Khalti', s.bank.khalti || '—'], ['Mobile banking', s.bank.mobile || '—'], ['Applied', s.date]]
  return (
    <div className="text-sm">
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[9rem_1fr]">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-ink/60">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
      <p className="mt-3">{s.description}</p>
      {s.note && <p className="mt-3 rounded-lg bg-red-50 p-2 text-red-800">Note: {s.note}</p>}
    </div>
  )
}

function Decision({ s }) {
  const { send } = useCatalogActions()
  const review = (status, note) => send(() => api.put(`/admin/sellers/${s.id}/status`, { status, note }), `${s.shopName} ${status}.`)
  const [asking, setAsking] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const reject = async (e) => {
    e.preventDefault()
    if (!note.trim()) return setError('Tell the seller what to fix.')
    if (await review('rejected', note.trim())) setAsking(false)
  }
  return (
    <span className="flex gap-2">
      {s.status !== 'Approved' && <button className="btn btn-dark btn-sm" onClick={() => review('approved')}>Approve</button>}
      {s.status !== 'Rejected' && <button className="btn btn-danger btn-sm" onClick={() => setAsking(true)}>Reject</button>}
      {asking && (
        <Modal title={`Reject ${s.shopName}`} onClose={() => setAsking(false)}>
          <form onSubmit={reject} className="space-y-3">
            <label className="block text-sm font-medium">Reason shown to the seller
              <textarea className="input mt-1" rows="3" value={note} onChange={(e) => { setNote(e.target.value); setError('') }} /></label>
            {error && <p className="text-xs text-red-700">{error}</p>}
            <button className="btn btn-danger">Reject application</button>
          </form>
        </Modal>
      )}
    </span>
  )
}

export function Applications() {
  const { db } = useStore()
  const [tab, setTab] = useState('Pending')
  const [view, setView] = useState(null)
  const list = db.sellers.filter((s) => tab === 'All' || s.status === tab)
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">{['Pending', 'Approved', 'Rejected', 'All'].map((t) => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className="btn btn-light btn-sm aria-pressed:bg-ink aria-pressed:text-white">{t}</button>)}</div>
      <Table empty={`No ${tab === 'All' ? '' : tab.toLowerCase() + ' '}applications`} head={['Shop', 'Owner', 'PAN', 'Applied', 'Status', '']} rows={list.map((s) => ({
        key: s.id, cells: [s.shopName, s.owner?.name, s.pan, s.date, <Badge>{s.status}</Badge>,
          <span className="flex gap-2"><button className="btn btn-light btn-sm" onClick={() => setView(s)}>Review</button><Decision s={s} /></span>],
      }))} />
      {view && <Modal title={view.shopName} onClose={() => setView(null)}><SellerDetails s={db.sellers.find((s) => s.id === view.id)} /></Modal>}
    </>
  )
}

const AccountBadge = ({ account }) => <Badge>{!account ? 'No login' : account.status === 'active' ? 'Active' : 'Suspended'}</Badge>
const AccountButton = ({ account, toggle }) => account && <button className="btn btn-light btn-sm" onClick={() => toggle(account)}>{account.status === 'active' ? 'Suspend' : 'Reactivate'}</button>

function AccountsNote({ status, message, accounts, total }) {
  if (status === 'loading') return <p className="mb-4 text-sm">Loading accounts…</p>
  if (status === 'failed') return <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">Accounts could not be loaded. {message}</p>
  return total > accounts.length && <p className="mb-4 text-sm">Showing the newest {accounts.length} of {total} accounts.</p>
}

export function Sellers() {
  const { db } = useStore()
  const list = useAccounts('seller')
  const [view, setView] = useState(null)
  return (
    <>
      <AccountsNote {...list} />
      <Table empty="No sellers" head={['Shop', 'Owner', 'Status', 'Products', 'Sales', 'Account', '']} rows={db.sellers.map((s) => {
        const { owner } = s
        const account = list.accounts.find((a) => a.id === owner?.id)
        return { key: s.id, cells: [s.shopName, owner?.name, <Badge>{s.status}</Badge>, db.products.filter((p) => p.sellerId === s.id).length,
          money(db.orders.filter((o) => o.sellerId === s.id && isSale(o)).reduce((t, o) => t + net(o), 0)), list.status === 'ready' && <AccountBadge account={account} />,
          <span className="flex gap-2"><button className="btn btn-light btn-sm" onClick={() => setView(s)}>View</button><AccountButton account={account} toggle={list.toggle} /></span>] }
      })} />
      {view && <Modal title={view.shopName} onClose={() => setView(null)}><SellerDetails s={view} /></Modal>}
    </>
  )
}

export function Customers() {
  const { db } = useStore()
  const list = useAccounts('customer')
  const [q, setQ] = useState('')
  const found = list.accounts.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <input className="input mb-4 max-w-sm" type="search" placeholder="Search customers" aria-label="Search customers" value={q} onChange={(e) => setQ(e.target.value)} />
      <AccountsNote {...list} />
      {list.status === 'ready' && <Table empty="No customers found" head={['Name', 'Email', 'Mobile', 'Orders', 'Spent', 'Account', '']} rows={found.map((u) => {
        const demo = db.users.find((x) => x.email === u.email)
        const mine = demo ? db.orders.filter((o) => o.customerId === demo.id) : []
        return { key: u.id, cells: [u.name, u.email, u.phone, mine.length, money(mine.filter(isSale).reduce((s, o) => s + o.total, 0)), <AccountBadge account={u} />, <AccountButton account={u} toggle={list.toggle} />] }
      })} />}
    </>
  )
}

export function Products() {
  const { db, confirm } = useStore()
  const { send, removeProduct } = useCatalogActions()
  const [edit, setEdit] = useState(null)
  const [q, setQ] = useState('')
  const list = db.products.filter((p) => `${p.name} ${p.sku} ${p.brand}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <input className="input mb-4 max-w-sm" type="search" placeholder="Search products" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
      <Table empty="No products found" head={['Product', 'Shop', 'Price', 'Stock', 'Listing', '']} rows={list.map((p) => ({
        key: p.id, cells: [<div className="flex items-center gap-3"><div className="w-12 shrink-0 rounded-lg bg-mist p-1"><ProductImage product={p} /></div><span className="min-w-40">{p.name}</span></div>, shopOf(db, p.sellerId)?.shopName, money(p.discountPrice || p.price), p.stock, <Badge>{p.active ? 'Visible' : 'Hidden'}</Badge>,
          <span className="flex flex-wrap gap-2">
            <button className="btn btn-light btn-sm" onClick={() => setEdit(p)}>Edit</button>
            <button className="btn btn-light btn-sm" onClick={() => send(() => api.put(`/admin/products/${p.id}/hidden`, { hidden: p.active }), p.active ? 'Product hidden.' : 'Product visible.')}>{p.active ? 'Hide' : 'Show'}</button>
            <button className="btn btn-danger btn-sm" onClick={() => confirm(`Delete ${p.name}?`, () => removeProduct(p.id))}>Delete</button></span>],
      }))} />
      {edit && <Modal title={`Edit ${edit.name}`} onClose={() => setEdit(null)} wide><ProductForm product={edit} onDone={() => setEdit(null)} /></Modal>}
    </>
  )
}

export function Categories() {
  const { db, toast, confirm } = useStore()
  const { send } = useCatalogActions()
  const [name, setName] = useState('')
  const [subs, setSubs] = useState({})
  const add = async (e) => {
    e.preventDefault()
    if (!name.trim()) return toast('Enter a category name.', true)
    if (await send(() => api.post('/admin/categories', { name }), 'Category added.')) setName('')
  }
  const addSub = async (c) => {
    const sub = (subs[c.id] || '').trim()
    if (!sub) return toast('Enter a subcategory name.', true)
    if (await send(() => api.post('/admin/categories', { name: sub, parent: c.id }), 'Subcategory added.')) setSubs({ ...subs, [c.id]: '' })
  }
  const remove = (id, message) => send(() => api.delete(`/admin/categories/${id}`), message)
  return (
    <div className="space-y-4">
      <form onSubmit={add} className="flex max-w-md gap-2"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="New category name" aria-label="New category name" /><button className="btn btn-dark">Add category</button></form>
      {db.categories.map((c) => (
        <article key={c.id} className="card">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">{c.name}</h2>
            <button className="btn btn-danger btn-sm" onClick={() => confirm(`Delete the category ${c.name}?`, () => remove(c.id, 'Category deleted.'))}>Delete</button></div>
          <div className="mt-3 flex flex-wrap gap-2">{c.subs.map((s) => (
            <span key={s} className="flex items-center gap-1 rounded-full bg-beige px-3 py-1 text-sm">{s}
              <button aria-label={`Remove ${s}`} onClick={() => confirm(`Remove ${s} from ${c.name}?`, () => remove(c.subIds[s], 'Subcategory removed.'))}>×</button></span>))}</div>
          <form onSubmit={(e) => { e.preventDefault(); addSub(c) }} className="mt-3 flex max-w-sm gap-2"><input className="input" placeholder="New subcategory" aria-label={`New subcategory for ${c.name}`} value={subs[c.id] || ''} onChange={(e) => setSubs({ ...subs, [c.id]: e.target.value })} /><button className="btn btn-light">Add</button></form>
        </article>
      ))}
    </div>
  )
}

export function Orders() {
  const { db } = useStore()
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [view, setView] = useState(null)
  const list = [...db.orders].sort(byDate).filter((o) => (!status || o.status === status) && `${o.id} ${o.address.name}`.toLowerCase().includes(q.toLowerCase()))
  const order = view && db.orders.find((o) => o.id === view)
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-xs" type="search" placeholder="Search order or customer" aria-label="Search orders" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input !w-auto" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{['Pending', 'Accepted', 'Processing', 'Shipped', 'Delivered', 'Rejected', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}</select>
      </div>
      <Table empty="No orders found" head={['Order', 'Date', 'Customer', 'Shop', 'Total', 'Payment', 'Status', '']} rows={list.map((o) => ({
        key: o.id, cells: [o.id, o.date, o.address.name, shopOf(db, o.sellerId)?.shopName, money(o.total), <Badge>{o.payment.status}</Badge>, <Badge>{o.status}</Badge>,
          <span className="flex flex-wrap gap-2"><button className="btn btn-light btn-sm" onClick={() => setView(o.id)}>View</button><OrderActions order={o} admin /></span>],
      }))} />
      {order && <Modal title={`Order ${order.id}`} onClose={() => setView(null)} wide><OrderBody order={order} /></Modal>}
    </>
  )
}

export function Payments() {
  const { db, run } = useStore()
  const mark = (o, status) => run((d) => {
    const x = d.orders.find((k) => k.id === o.id)
    x.payment.status = status
    act.notify(d, x.customerId, `Payment for ${x.id}: ${status.toLowerCase()}.`)
  }, `Payment marked ${status.toLowerCase()}.`)
  const payout = (p, status) => run((d) => {
    d.payouts.find((x) => x.id === p.id).status = status
    act.notify(d, p.sellerId, `Your payout of ${money(p.amount)} was ${status.toLowerCase()}.`)
  }, `Payout ${status.toLowerCase()}.`)
  return (
    <div className="space-y-8">
      <section><h2 className="mb-2 text-xl">Order payments</h2>
        <Table empty="No payments" head={['Order', 'Date', 'Method', 'Reference', 'Amount', 'Status', '']} rows={[...db.orders].sort(byDate).map((o) => ({
          key: o.id, cells: [o.id, o.date, o.payment.method, o.payment.ref || '—', money(o.total), <Badge>{o.payment.status}</Badge>,
            o.payment.status === 'Awaiting verification' && <span className="flex gap-2"><button className="btn btn-dark btn-sm" onClick={() => mark(o, 'Paid')}>Verify paid</button><button className="btn btn-danger btn-sm" onClick={() => mark(o, 'Failed')}>Mark failed</button></span>],
        }))} /></section>
      <section><h2 className="mb-2 text-xl">Seller payouts</h2>
        <Table empty="No payout requests" head={['Date', 'Shop', 'Amount', 'Status', '']} rows={db.payouts.map((p) => ({
          key: p.id, cells: [p.date, shopOf(db, p.sellerId)?.shopName, money(p.amount), <Badge>{p.status}</Badge>,
            p.status === 'Requested' && <span className="flex gap-2"><button className="btn btn-dark btn-sm" onClick={() => payout(p, 'Paid')}>Mark paid</button><button className="btn btn-danger btn-sm" onClick={() => payout(p, 'Rejected')}>Reject</button></span>],
        }))} /></section>
    </div>
  )
}

export function Refunds() {
  const { db, run } = useStore()
  const set = (r, status) => run((d) => {
    const x = d.refunds.find((k) => k.id === r.id)
    x.status = status
    if (status === 'Refunded') { const o = d.orders.find((k) => k.id === x.orderId); if (o && o.payment.status === 'Paid') o.payment.status = 'Refunded' }
    act.notify(d, x.userId, `Your ${x.type.toLowerCase()} request for ${x.orderId} is ${status.toLowerCase()}.`)
  }, `Request ${status.toLowerCase()}.`)
  return (
    <Table empty="No return, exchange or refund requests" head={['Order', 'Type', 'Reason', 'Amount', 'Date', 'Status', '']} rows={db.refunds.map((r) => ({
      key: r.id, cells: [r.orderId, r.type, r.reason, money(r.amount), r.date, <Badge>{r.status}</Badge>,
        <span className="flex gap-2">
          {r.status === 'Requested' && <><button className="btn btn-dark btn-sm" onClick={() => set(r, 'Approved')}>Approve</button><button className="btn btn-danger btn-sm" onClick={() => set(r, 'Rejected')}>Reject</button></>}
          {r.status === 'Approved' && <button className="btn btn-dark btn-sm" onClick={() => set(r, r.type === 'Exchange' ? 'Completed' : 'Refunded')}>{r.type === 'Exchange' ? 'Mark completed' : 'Mark refunded'}</button>}
        </span>],
    }))} />
  )
}

export function Reviews() {
  const { db, run, confirm } = useStore()
  return (
    <Table empty="No reviews" head={['Product', 'Reviewer', 'Rating', 'Review', 'Shown', '']} rows={db.reviews.map((r) => ({
      key: r.id, cells: [db.products.find((p) => p.id === r.productId)?.name || 'Removed product', r.name, '★'.repeat(r.rating), r.text, <Badge>{r.hidden ? 'Hidden' : 'Visible'}</Badge>,
        <span className="flex gap-2"><button className="btn btn-light btn-sm" onClick={() => run((d) => { const x = d.reviews.find((k) => k.id === r.id); x.hidden = !x.hidden }, r.hidden ? 'Review shown.' : 'Review hidden.')}>{r.hidden ? 'Show' : 'Hide'}</button>
          <button className="btn btn-danger btn-sm" onClick={() => confirm('Delete this review?', () => run((d) => { d.reviews = d.reviews.filter((k) => k.id !== r.id) }, 'Review deleted.'))}>Delete</button></span>],
    }))} />
  )
}

export function Banners() {
  const { db, run, confirm } = useStore()
  const blank = { title: '', text: '', link: '/shop' }
  const form = useForm(blank, { title: 'required', text: 'required', link: (v) => (/^\//.test(v || '') ? '' : 'Start the link with / (for example /shop).') })
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
      <Table empty="No banners. The home page will show a default one." head={['Title', 'Text', 'Link', 'Status', '']} rows={db.banners.map((b) => ({
        key: b.id, cells: [b.title, b.text, b.link, <Badge>{b.active ? 'Active' : 'Suspended'}</Badge>,
          <span className="flex gap-2"><button className="btn btn-light btn-sm" onClick={() => run((d) => { const x = d.banners.find((k) => k.id === b.id); x.active = !x.active })}>{b.active ? 'Turn off' : 'Turn on'}</button>
            <button className="btn btn-danger btn-sm" onClick={() => confirm(`Delete the banner ${b.title}?`, () => run((d) => { d.banners = d.banners.filter((k) => k.id !== b.id) }, 'Banner deleted.'))}>Delete</button></span>],
      }))} />
      <form noValidate onSubmit={form.submit((v) => { run((d) => { d.banners.push({ id: uid('b'), ...v, active: true }) }, 'Banner added.'); form.setValues(blank) })} className="card space-y-3">
        <h2 className="text-xl">New banner</h2><Field form={form} name="title" label="Title" /><Field form={form} name="text" label="Text" rows={2} /><Field form={form} name="link" label="Button link" />
        <Submit form={form}>Add banner</Submit>
      </form>
    </div>
  )
}

export const CouponsPage = () => <Coupons />

function Ticket({ t }) {
  const { run } = useStore()
  const [reply, setReply] = useState(t.reply)
  const save = (status) => run((d) => {
    const x = d.complaints.find((k) => k.id === t.id)
    x.reply = reply.trim(); x.status = status
    if (x.userId) act.notify(d, x.userId, `Support replied to "${x.subject}".`)
  }, status === 'Resolved' ? 'Marked as resolved.' : 'Reply saved.')
  return (
    <article className="card text-sm">
      <p><b>{t.subject}</b> <Badge>{t.status}</Badge> <span className="text-ink/50">from {t.from} ({t.email}) on {t.date}</span></p>
      <p className="mt-1">{t.text}</p>
      <textarea className="input mt-3" rows="2" aria-label={`Reply to ${t.subject}`} placeholder="Write a reply" value={reply} onChange={(e) => setReply(e.target.value)} />
      <div className="mt-2 flex gap-2"><button className="btn btn-light btn-sm" onClick={() => reply.trim() && save(t.status)} disabled={!reply.trim()}>Save reply</button>
        {t.status !== 'Resolved' && <button className="btn btn-dark btn-sm" onClick={() => save('Resolved')}>Resolve</button>}</div>
    </article>
  )
}
export function Complaints() {
  const { db } = useStore()
  return db.complaints.length ? <div className="space-y-3">{db.complaints.map((t) => <Ticket key={t.id} t={t} />)}</div> : <Empty title="No complaints or messages" />
}

export function Reports() {
  const { db } = useStore()
  const live = sales(db)
  const items = live.flatMap((o) => o.items.map((i) => ({ ...i, shop: shopOf(db, o.sellerId)?.shopName, cat: db.products.find((p) => p.id === i.productId)?.category || 'Removed' })))
  const csv = () => downloadCsv('orders.csv', [['Order', 'Date', 'Customer', 'Shop', 'Status', 'Payment', 'Total'], ...db.orders.map((o) => [o.id, o.date, o.address.name, shopOf(db, o.sellerId)?.shopName, o.status, o.payment.status, o.total])])
  return (
    <>
      <button className="btn btn-light mb-4" onClick={csv}>Download orders as CSV</button>
      <div className="grid gap-4 lg:grid-cols-2">
        <Bars title="Sales by month" data={monthly(db.orders)} format={money} />
        <Bars title="Sales by shop" data={group(items, (i) => i.shop, (i) => i.price * i.qty)} format={money} />
        <Bars title="Sales by category" data={group(items, (i) => i.cat, (i) => i.price * i.qty)} format={money} />
        <Bars title="Orders by status" data={group(db.orders, (o) => o.status, () => 1)} />
        <Bars title="Payment methods used" data={group(db.orders, (o) => o.payment.method, () => 1)} />
        <Bars title="Most viewed products" data={[...db.products].sort((a, b) => b.views - a.views).slice(0, 6).map((p) => [p.name, p.views])} />
      </div>
    </>
  )
}

export function Settings() {
  const { db, run, reset, confirm } = useStore()
  const s = db.settings
  const form = useForm({ announcement: s.announcement, feeValley: s.feeValley, feeOutside: s.feeOutside, freeFrom: s.freeFrom, commission: s.commission, supportEmail: s.supportEmail }, {
    feeValley: 'whole', feeOutside: 'whole', freeFrom: 'whole', supportEmail: 'email',
    commission: (v) => (v !== '' && Number(v) >= 0 && Number(v) <= 50 ? '' : 'Enter a percent from 0 to 50.'),
  })
  const save = (v) => run((d) => { d.settings = { ...d.settings, announcement: v.announcement, supportEmail: v.supportEmail, feeValley: Number(v.feeValley), feeOutside: Number(v.feeOutside), freeFrom: Number(v.freeFrom), commission: Number(v.commission) } }, 'Settings saved.')
  return (
    <div className="max-w-xl space-y-6">
      <form noValidate onSubmit={form.submit(save)} className="card grid gap-3 sm:grid-cols-2">
        <Field form={form} name="announcement" label="Announcement bar (leave empty to hide)" className="sm:col-span-2" />
        <Field form={form} name="feeValley" label="Delivery fee, Kathmandu Valley (Rs.)" type="number" /><Field form={form} name="feeOutside" label="Delivery fee, outside valley (Rs.)" type="number" />
        <Field form={form} name="freeFrom" label="Free delivery from (Rs.)" type="number" /><Field form={form} name="commission" label="Marketplace commission (%)" type="number" />
        <Field form={form} name="supportEmail" label="Support email" type="email" className="sm:col-span-2" />
        <div className="sm:col-span-2"><Submit form={form}>Save settings</Submit></div>
      </form>
      <div className="card text-sm"><p>Newsletter subscribers: <b>{db.subscribers.length}</b></p>
        <button className="btn btn-danger mt-4" onClick={() => confirm('Restore all demo data? Every change you made will be lost. Login accounts are not affected.', reset)}>Restore demo data</button></div>
    </div>
  )
}
