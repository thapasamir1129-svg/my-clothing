import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { clearBag, saveAddress } from '../features/shopping/shoppingSlice.js'
import Waiting from '../components/Waiting.jsx'
import { useStore } from '../store/store.jsx'
import * as act from '../store/actions.js'
import { Badge, Empty, Field, Submit, useForm } from '../components/ui.jsx'
import { money } from '../lib/utils.js'
import { PAYMENT_METHODS } from '../data/seed.js'
import { DISTRICTS } from '../data/districts.js'
import { sizeName } from '../components/ProductCard.jsx'
import { Summary } from './Cart.jsx'

// The form starts with the saved address, so it waits until that is loaded.
export default function Checkout() {
  const { bag } = useStore()
  return bag.ready ? <CheckoutForm /> : <Waiting on={bag} title="Your bag could not be loaded" />
}

function CheckoutForm() {
  const { db, run, user, attempt } = useStore()
  const dispatch = useDispatch()
  const go = useNavigate()
  const [code, setCode] = useState(useLocation().state?.code || '')
  const saved = user?.addresses?.[0]
  const form = useForm(
    { name: saved?.name || user?.name || '', email: user?.email || '', phone: saved?.phone || user?.phone || '', line: saved?.line || '', city: saved?.city || '', district: saved?.district || 'Kathmandu', method: PAYMENT_METHODS[0], save: !saved },
    { name: 'required', email: 'email', phone: 'phone', line: 'required', city: 'required' },
  )
  const q = act.quote(db, code, form.values.district)

  if (!q.lines.length) return <Empty title="Nothing to check out"><Link className="btn btn-dark" to="/shop">Go to shop</Link></Empty>
  if (user && user.role !== 'customer') return <Empty title="You cannot order from this account" text="Seller and admin accounts cannot place orders. Log out, or use a customer account." />

  const place = (v) => {
    const address = { name: v.name, email: v.email, phone: v.phone, line: v.line, city: v.city, district: v.district }
    const ids = run((d) => act.placeOrder(d, { address, method: v.method, code }))
    if (!ids) return
    const known = user?.addresses.some((a) => a.line === address.line && a.city === address.city && a.district === address.district && a.name === address.name && a.phone === address.phone)
    attempt(() => dispatch(clearBag()))
    if (user && v.save && !known) attempt(() => dispatch(saveAddress(null, address)))
    go(`/payment/${ids.join(',')}`, { replace: true })
  }

  return (
    <form onSubmit={form.submit(place)} noValidate className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        <h1 className="text-3xl">Checkout</h1>
        {!user && <p className="rounded-2xl bg-mist p-4 text-sm">You can order as a guest. Have an account? <Link className="link" to="/login" state={{ from: '/checkout', code }}>Log in</Link> to use a saved address.</p>}
        {user?.addresses.length > 1 && (
          <label className="block text-sm font-medium">Use a saved address
            <select className="input mt-1" onChange={(e) => { const { name, phone, line, city, district } = user.addresses[e.target.value]; form.setValues((v) => ({ ...v, name, phone, line, city, district })) }}>
              {user.addresses.map((a, i) => <option key={a.id} value={i}>{a.name}, {a.line}, {a.city}</option>)}
            </select>
          </label>
        )}
        <fieldset className="card grid gap-3 sm:grid-cols-2">
          <h2 className="text-xl sm:col-span-2">Customer information</h2>
          <Field form={form} name="name" label="Full name" autoComplete="name" />
          <Field form={form} name="phone" label="Mobile number" type="tel" autoComplete="tel-national" placeholder="98XXXXXXXX" />
          <Field form={form} name="email" label="Email" type="email" autoComplete="email" className="sm:col-span-2" />
          <h2 className="mt-2 text-xl sm:col-span-2">Delivery address</h2>
          <Field form={form} name="line" label="Street, tole, ward" autoComplete="street-address" className="sm:col-span-2" />
          <Field form={form} name="city" label="City or municipality" autoComplete="address-level2" />
          <Field form={form} name="district" label="District" options={DISTRICTS} />
          {user && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={form.values.save} onChange={(e) => form.set('save', e.target.checked)} /> Save this address</label>}
        </fieldset>
        <fieldset className="card">
          <h2 className="mb-3 text-xl">Payment method</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {PAYMENT_METHODS.map((m) => (
              <label key={m} className={`flex items-center gap-2 rounded-xl border p-3 text-sm ${form.values.method === m ? 'border-ink bg-beige' : 'border-ink/15'}`}>
                <input type="radio" name="method" checked={form.values.method === m} onChange={() => form.set('method', m)} /> {m}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <Summary q={q} code={code} setCode={setCode}>
        <ul className="my-3 border-t border-ink/20 pt-3 text-sm">{q.lines.map((l) => <li key={l.productId + l.size + l.color}>{l.qty} × {l.product.name} <span className="text-ink/65">({l.color}, {sizeName(l.size)})</span></li>)}</ul>
        <Submit form={form} className="w-full">Place order</Submit>
        <p className="mt-3 text-xs text-ink/70">By ordering you agree to our <Link className="link" to="/terms">terms</Link> and <Link className="link" to="/delivery">returns policy</Link>.</p>
      </Summary>
    </form>
  )
}

function FakeQr() {
  return (
    <div className="grid size-44 place-items-center rounded-xl border-2 border-dashed border-ink/40 bg-mist p-3 text-center text-sm">
      QR placeholder<br />Not scannable
    </div>
  )
}

export function Payment() {
  const { ids } = useParams()
  const { db, run, user, toast } = useStore()
  const [ref, setRef] = useState('')
  const orders = db.orders.filter((o) => ids.split(',').includes(o.id) && act.canSee(db, o))
  if (!orders.length) return <Empty title="Order not found" />
  const { method, status } = orders[0].payment
  const total = orders.reduce((s, o) => s + o.total, 0)
  const pay = (e) => {
    e.preventDefault()
    if (ref.trim().length < 6) return toast('Enter a reference of at least 6 characters.', true)
    run((d) => act.submitPayment(d, orders.map((o) => o.id), ref.trim()), 'Reference submitted.')
  }
  const steps = {
    eSewa: ['Open your eSewa app.', 'Choose Send money and enter the marketplace number shown at launch.', 'Pay the exact total and copy the transaction code.'],
    Khalti: ['Open your Khalti app.', 'Choose Send money to the marketplace number shown at launch.', 'Pay the exact total and copy the transaction ID.'],
    'Mobile Banking': ['Open your bank app.', 'Transfer the total to the marketplace account shown at launch.', 'Put your order number in the remarks and copy the reference.'],
    'QR Payment': ['Scan the marketplace QR with your wallet or bank app.', 'Pay the exact total.', 'Copy the transaction reference.'],
  }[method]

  return (
    <div className="card mx-auto max-w-xl text-center">
      <h1 className="text-3xl">{status === 'Awaiting payment' ? `Pay with ${method}` : 'Thank you. Your order is placed.'}</h1>
      <p className="mt-2 text-sm">Order {orders.map((o) => o.id).join(', ')} · Total <b>{money(total)}</b></p>
      <p className="my-3">Payment status: <Badge>{status}</Badge></p>
      {status === 'Awaiting payment' && <>
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Demo only. No payment gateway is connected, so do not send real money. Type any made-up reference to continue.</p>
        <div className="my-4 flex justify-center"><FakeQr /></div>
        <ol className="list-decimal pl-5 text-left text-sm">{steps.map((s) => <li key={s}>{s}</li>)}</ol>
        <form onSubmit={pay} className="mt-4 flex gap-2"><input className="input" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Transaction reference" aria-label="Transaction reference" /><button className="btn btn-dark">Confirm</button></form>
      </>}
      {status === 'Awaiting verification' && <p className="text-sm">We received your reference. An admin checks it before it is marked as paid.</p>}
      {status === 'Pay on delivery' && <p className="text-sm">Please keep {money(total)} ready for the delivery person.</p>}
      {!user && <p className="mt-3 text-sm">Keep your order number. You need it and your mobile number to track the order.</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link className="btn btn-dark" to={user ? '/account/orders' : '/track'}>Track my order</Link>
        <Link className="btn btn-light" to="/shop">Continue shopping</Link>
      </div>
    </div>
  )
}
