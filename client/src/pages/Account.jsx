import { useState } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { changePassword, updateProfile } from '../features/auth/authSlice.js'
import { useStore } from '../store/store.jsx'
import { api } from '../api/client.js'
import OrderCard from '../components/OrderCard.jsx'
import { day, label, toBuyerOrder } from '../features/orders/orders.js'
import { unreadSet } from '../features/ui/uiSlice.js'
import { usePaged } from '../lib/usePaged.jsx'
import { Badge, Empty, Field, Modal, Submit, Table, useForm } from '../components/ui.jsx'
import { Grid } from '../components/ProductCard.jsx'
import Waiting from '../components/Waiting.jsx'
import { toProduct } from '../features/catalog/catalogSlice.js'
import { removeAddress, saveAddress } from '../features/shopping/shoppingSlice.js'
import { useApi } from '../lib/useApi.js'
import { money, niceDate } from '../lib/utils.js'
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

function Orders() {
  const { attempt, confirm, toast } = useStore()
  const list = usePaged('/orders', { limit: 10 })
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(null) // { order, part }
  const [req, setReq] = useState({ type: 'return', reason: '' })
  if (!list.data) return <Waiting on={list} title="Your orders could not be loaded" />
  if (!list.data.length) return <Empty title="No orders yet"><Link className="btn btn-dark" to="/shop">Start shopping</Link></Empty>
  const send = async (request, message) => {
    setBusy(true)
    const done = await attempt(request, message)
    setBusy(false)
    list.reload()
    return !!done
  }
  const cancel = (order, p) => confirm(`Cancel the items from ${p.shop} in order ${order.id}?`, () => send(() => api.put(`/orders/${order.id}/parts/${p.id}/cancelled`), 'Cancelled.'))
  const ask = async (e) => {
    e.preventDefault()
    if (!req.reason.trim()) return toast('Tell us the reason.', true)
    if (await send(() => api.post(`/orders/${asking.order.id}/parts/${asking.part.id}/return`, req), 'Request sent.')) { setAsking(null); setReq({ type: 'return', reason: '' }) }
  }
  const wait = busy || list.reloading
  return (
    <div className="space-y-4">
      {list.data.map(toBuyerOrder).map((o) => (
        <OrderCard key={o.id} order={o} onChange={list.reload} actions={(p) => <>
          {p.canCancel && <button className="btn btn-danger btn-sm" disabled={wait} onClick={() => cancel(o, p)}>Cancel these items</button>}
          {p.canReturn && <button className="btn btn-light btn-sm" disabled={wait} onClick={() => setAsking({ order: o, part: p })}>Return or exchange</button>}
        </>} />
      ))}
      {list.pager}
      {asking && (
        <Modal title={`Return or exchange: ${asking.part.shop}`} onClose={() => setAsking(null)}>
          <form onSubmit={ask} className="space-y-3">
            <select className="input" aria-label="Request type" value={req.type} onChange={(e) => setReq({ ...req, type: e.target.value })}><option value="return">Return</option><option value="exchange">Exchange</option></select>
            <textarea className="input" rows="3" maxLength={500} aria-label="Reason" placeholder="Reason" value={req.reason} onChange={(e) => setReq({ ...req, reason: e.target.value })} />
            <button className="btn btn-dark" disabled={busy}>Send request</button>
          </form>
        </Modal>
      )}
    </div>
  )
}

function Payments() {
  const list = usePaged('/orders')
  if (!list.data) return <Waiting on={list} title="Your payments could not be loaded" />
  return <><Table head={['Order', 'Date', 'Method', 'Reference', 'Amount', 'Status']} empty="No payments yet" rows={list.data.map(toBuyerOrder).map((o) => ({ key: o.id, cells: [o.id, niceDate(o.date), o.payment.method, o.payment.ref || '—', money(o.total), <Badge>{o.payment.status}</Badge>] }))} />{list.pager}</>
}

function Returns() {
  const list = useApi('/returns')
  if (!list.data) return <Waiting on={list} title="Your requests could not be loaded" />
  return <Table head={['Order', 'Shop', 'Type', 'Reason', 'Amount', 'Status', 'Answer']} empty="No requests. Open My orders to start one." rows={list.data.map((r) => ({ key: r.id, cells: [r.number, r.shop, label(r.type), r.reason, money(r.amount / 100), <Badge>{label(r.status)}</Badge>, r.note || r.reference || '—'] }))} />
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

export function Notifications() {
  const { attempt } = useStore()
  const dispatch = useDispatch()
  const list = useApi('/notifications')
  if (!list.data) return <Waiting on={list} title="Notifications could not be loaded" />
  if (!list.data.length) return <Empty title="No notifications" />
  const read = async () => {
    if (!(await attempt(() => api.put('/notifications/read'), 'Marked as read.'))) return
    dispatch(unreadSet(0))
    list.reload()
  }
  return (
    <>
      {list.data.some((n) => !n.read) && <button className="btn btn-light btn-sm mb-3" onClick={read}>Mark all as read</button>}
      <ul className="space-y-2">{list.data.map((n) => <li key={n.id} className={`rounded-xl p-3 text-sm ${n.read ? 'bg-mist' : 'bg-beige font-medium'}`}>{n.link ? <Link className="link" to={n.link}>{n.text}</Link> : n.text} <span className="text-xs text-ink/65">{niceDate(day(n.createdAt))}</span></li>)}</ul>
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
  const { user, logOut, confirm } = useStore()
  const go = useNavigate()
  if (user?.role !== 'customer') return <Empty title="Customer account" text="Log in as a customer to see this page."><Link className="btn btn-dark" to="/login">Log in</Link></Empty>
  const content = {
    profile: <Profile />, orders: <Orders />, wishlist: <Wishlist />, addresses: <Addresses />, password: <Password />, notifications: <Notifications />,
    payments: <Payments />, returns: <Returns />,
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
