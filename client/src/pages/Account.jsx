import { useState } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { changePassword, updateProfile } from '../features/auth/authSlice.js'
import { useStore } from '../store/store.jsx'
import * as act from '../store/actions.js'
import { Badge, Empty, Field, Modal, Submit, Table, useForm } from '../components/ui.jsx'
import { Grid } from '../components/ProductCard.jsx'
import Waiting from '../components/Waiting.jsx'
import { toProduct } from '../features/catalog/catalogSlice.js'
import { removeAddress, saveAddress } from '../features/shopping/shoppingSlice.js'
import { useApi } from '../lib/useApi.js'
import { money, niceDate } from '../lib/utils.js'
import { ORDER_FLOW } from '../data/seed.js'
import { DISTRICTS } from '../data/districts.js'

const tabs = { profile: 'My profile', orders: 'My orders', wishlist: 'Wishlist', addresses: 'Saved addresses', payments: 'Payment history', returns: 'Returns and exchanges', notifications: 'Notifications', password: 'Change password' }

function Profile() {
  const { user, attempt } = useStore()
  const dispatch = useDispatch()
  const [editing, setEditing] = useState(false)
  const form = useForm({ name: user.name, phone: user.phone }, { name: 'required', phone: 'phone' })
  if (!editing) return (
    <div className="card max-w-md text-sm">
      {[['Name', user.name], ['Email', user.email], ['Mobile', user.phone]].map(([k, v]) => <p key={k} className="mb-2"><span className="text-ink/60">{k}:</span> {v}</p>)}
      <button className="btn btn-dark mt-2" onClick={() => setEditing(true)}>Edit profile</button>
    </div>
  )
  return (
    <form noValidate className="card max-w-md space-y-3" onSubmit={form.submit(async (v) => { if (await attempt(() => dispatch(updateProfile(v)), 'Profile saved.', form)) setEditing(false) })}>
      <Field form={form} name="name" label="Full name" />
      <Field form={form} name="phone" label="Mobile number" />
      <Submit form={form}>Save changes</Submit>
    </form>
  )
}

export function Track({ order }) {
  if (['Rejected', 'Cancelled'].includes(order.status)) return <p><Badge>{order.status}</Badge></p>
  const at = ORDER_FLOW.indexOf(order.status)
  return (
    <ol className="grid grid-cols-5 gap-1 text-center text-[11px] sm:text-xs">
      {ORDER_FLOW.map((s, i) => (
        <li key={s}><div className={`mb-1 h-1.5 rounded-full ${i <= at ? 'bg-ink' : 'bg-ink/10'}`} />{s}<br /><span className="text-ink/65">{((h) => h && niceDate(h.date).replace(/ \d{4}$/, ''))(order.history.find((h) => h.status === s))}</span></li>
      ))}
    </ol>
  )
}

function Orders() {
  const { db, user, run, confirm, toast } = useStore()
  const [asking, setAsking] = useState(null)
  const [req, setReq] = useState({ type: 'Return', reason: '' })
  const orders = db.orders.filter((o) => o.customerId === user.id)
  if (!orders.length) return <Empty title="No orders yet"><Link className="btn btn-dark" to="/shop">Start shopping</Link></Empty>
  const send = (e) => {
    e.preventDefault()
    if (!req.reason.trim()) return toast('Tell us the reason.', true)
    if (run((d) => act.requestReturn(d, asking, req.type, req.reason), 'Request sent.')) setAsking(null)
  }
  return (
    <div className="space-y-4">
      {orders.map((o) => (
        <article key={o.id} className="card">
          <div className="flex flex-wrap justify-between gap-2"><h2 className="text-lg">{o.id}</h2><span className="text-sm">{niceDate(o.date)} · {money(o.total)} · <Badge>{o.payment.status}</Badge></span></div>
          <ul className="my-3 text-sm">{o.items.map((i) => <li key={i.productId + i.size + i.color}><Link to={`/product/${i.productId}`} className="link">{i.name}</Link> · {i.color}, {i.size} × {i.qty}</li>)}</ul>
          <Track order={o} />
          <div className="mt-3 flex flex-wrap gap-2">
            {o.payment.status === 'Awaiting payment' && !['Rejected', 'Cancelled'].includes(o.status) && <Link className="btn btn-dark btn-sm" to={`/payment/${o.id}`}>Pay now</Link>}
            {['Pending', 'Accepted'].includes(o.status) && <button className="btn btn-danger btn-sm" onClick={() => confirm(`Cancel order ${o.id}?`, () => run((d) => act.setOrderStatus(d, o.id, 'Cancelled'), 'Order cancelled.'))}>Cancel order</button>}
            {o.status === 'Delivered' && <button className="btn btn-light btn-sm" onClick={() => setAsking(o.id)}>Return or exchange</button>}
          </div>
        </article>
      ))}
      {asking && (
        <Modal title={`Return or exchange ${asking}`} onClose={() => setAsking(null)}>
          <form onSubmit={send} className="space-y-3">
            <select className="input" aria-label="Request type" value={req.type} onChange={(e) => setReq({ ...req, type: e.target.value })}><option>Return</option><option>Exchange</option></select>
            <textarea className="input" rows="3" aria-label="Reason" placeholder="Reason" value={req.reason} onChange={(e) => setReq({ ...req, reason: e.target.value })} />
            <button className="btn btn-dark">Send request</button>
          </form>
        </Modal>
      )}
    </div>
  )
}

function Addresses() {
  const { user, attempt, confirm } = useStore()
  const dispatch = useDispatch()
  const [editing, setEditing] = useState(null)
  const blank = { name: user.name, phone: user.phone, line: '', city: '', district: 'Kathmandu' }
  const form = useForm(blank, { name: 'required', phone: 'phone', line: 'required', city: 'required' })
  const start = (address) => { const { id = null, ...values } = address || blank; setEditing(id); form.setErrors({}); form.setValues(values) }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-3">
        {!user.addresses.length && <Empty title="No saved addresses" />}
        {user.addresses.map((a) => (
          <div key={a.id} className="card text-sm">
            <p className="font-medium">{a.name} · {a.phone}</p><p>{a.line}, {a.city}, {a.district}</p>
            <div className="mt-2 flex gap-2">
              <button className="btn btn-light btn-sm" onClick={() => start(a)}>Edit</button>
              <button className="btn btn-danger btn-sm" onClick={() => confirm('Delete this address?', async () => { if (await attempt(() => dispatch(removeAddress(a.id)), 'Address deleted.') && editing === a.id) start(null) })}>Delete</button>
            </div>
          </div>
        ))}
      </div>
      <form noValidate className="card space-y-3 self-start" onSubmit={form.submit(async (v) => { if (await attempt(() => dispatch(saveAddress(editing, v)), 'Address saved.', form)) start(null) })}>
        <h2 className="text-lg">{editing ? 'Edit address' : 'Add an address'}</h2>
        <Field form={form} name="name" label="Name" /><Field form={form} name="phone" label="Phone" />
        <Field form={form} name="line" label="Street, tole, ward" /><Field form={form} name="city" label="City" />
        <Field form={form} name="district" label="District" options={DISTRICTS} />
        <div className="flex gap-2"><Submit form={form}>Save address</Submit>{editing && <button type="button" className="btn btn-light" onClick={() => start(null)}>Cancel</button>}</div>
      </form>
    </div>
  )
}

export function Password() {
  const { attempt } = useStore()
  const dispatch = useDispatch()
  const blank = { current: '', password: '', confirm: '' }
  const form = useForm(blank, {
    current: 'required', password: 'password', confirm: (v, all) => (v === all.password ? '' : 'Passwords do not match.'),
  })
  return (
    <form noValidate className="card max-w-md space-y-3" onSubmit={form.submit(async ({ current, password }) => { if (await attempt(() => dispatch(changePassword({ current, password })), 'Password changed. Other devices were logged out.', form)) form.setValues(blank) })}>
      <Field form={form} name="current" label="Current password" type="password" />
      <Field form={form} name="password" label="New password" type="password" />
      <Field form={form} name="confirm" label="Confirm new password" type="password" />
      <Submit form={form}>Change password</Submit>
    </form>
  )
}

export function Notifications({ to }) {
  const { db, run } = useStore()
  const list = db.notifications.filter((n) => n.to === to)
  if (!list.length) return <Empty title="No notifications" />
  return (
    <>
      <button className="btn btn-light btn-sm mb-3" onClick={() => run((d) => { d.notifications.forEach((n) => { if (n.to === to) n.read = true }) }, 'Marked as read.')}>Mark all as read</button>
      <ul className="space-y-2">{list.map((n) => <li key={n.id} className={`rounded-xl p-3 text-sm ${n.read ? 'bg-mist' : 'bg-beige font-medium'}`}>{n.text} <span className="text-xs text-ink/65">{niceDate(n.date)}</span></li>)}</ul>
    </>
  )
}

export function Wishlist() {
  const { user } = useStore()
  const ids = user?.wishlist || []
  const found = useApi(ids.length ? '/products' : null, { ids: ids.join(), limit: 100 })
  if (user?.role !== 'customer') return <Empty title="Log in to see your wishlist"><Link className="btn btn-dark" to="/login" state={{ from: '/wishlist' }}>Log in</Link></Empty>
  if (!ids.length) return <Empty title="Your wishlist is empty" text="Tap the heart on any product to save it."><Link className="btn btn-dark" to="/shop">Browse products</Link></Empty>
  if (!found.data) return <Waiting on={found} title="Your wishlist could not be loaded" />
  return <Grid products={ids.map((id) => found.data.find((p) => p.id === id)).filter(Boolean).map(toProduct)} />
}

export default function Account() {
  const { tab = 'profile' } = useParams()
  const { db, user, logOut, confirm } = useStore()
  const go = useNavigate()
  if (user?.role !== 'customer') return <Empty title="Customer account" text="Log in as a customer to see this page."><Link className="btn btn-dark" to="/login">Log in</Link></Empty>
  const orders = db.orders.filter((o) => o.customerId === user.id)
  const returns = db.refunds.filter((r) => r.userId === user.id)
  const content = {
    profile: <Profile />, orders: <Orders />, wishlist: <Wishlist />, addresses: <Addresses />, password: <Password />, notifications: <Notifications to={user.id} />,
    payments: <Table head={['Order', 'Date', 'Method', 'Reference', 'Amount', 'Status']} empty="No payments yet" rows={orders.map((o) => ({ key: o.id, cells: [o.id, o.date, o.payment.method, o.payment.ref || '—', money(o.total), <Badge>{o.payment.status}</Badge>] }))} />,
    returns: <Table head={['Order', 'Type', 'Reason', 'Amount', 'Status']} empty="No requests. Open My orders to start one." rows={returns.map((r) => ({ key: r.id, cells: [r.orderId, r.type, r.reason, money(r.amount), <Badge>{r.status}</Badge>] }))} />,
  }[tab]
  return (
    <div className="grid gap-6 md:grid-cols-[14rem_1fr]">
      <nav className="flex gap-2 overflow-x-auto md:flex-col">
        {Object.entries(tabs).map(([k, label]) => <NavLink key={k} to={`/account/${k}`} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${tab === k ? 'bg-ink text-white' : 'hover:bg-mist'}`}>{label}</NavLink>)}
        <button className="whitespace-nowrap rounded-full px-4 py-2 text-left text-sm text-red-700" onClick={() => confirm('Log out of your account?', async () => { if (await logOut()) go('/') })}>Logout</button>
      </nav>
      <section className="min-w-0"><h1 className="mb-4 text-3xl">{tabs[tab] || 'Account'}</h1>{content || <Empty title="Page not found" />}</section>
    </div>
  )
}
