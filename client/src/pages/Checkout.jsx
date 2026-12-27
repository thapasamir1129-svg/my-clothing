import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { api } from '../api/client.js'
import { noAnswer } from '../api/waking.js'
import { checkoutKey, forgetCheckoutKey } from '../features/orders/checkoutKey.js'
import { METHODS, toBuyerOrder } from '../features/orders/orders.js'
import { goAndPay } from '../features/orders/pay.js'
import { toItems, useQuote } from '../features/orders/useQuote.js'
import { clearBag, saveAddress } from '../features/shopping/shoppingSlice.js'
import OrderCard from '../components/OrderCard.jsx'
import Waiting from '../components/Waiting.jsx'
import { useApi } from '../lib/useApi.js'
import { useStore } from '../store/store.jsx'
import { Empty, Field, Submit, useForm } from '../components/ui.jsx'
import { exactMoney, money } from '../lib/utils.js'
import { DEMO } from '../lib/live.js'
import { DISTRICTS } from '../data/districts.js'
import { sizeName } from '../components/ProductCard.jsx'
import { Summary } from './Cart.jsx'

// The form starts with the saved address, so it waits until that is loaded.
export default function Checkout() {
  const { bag, user } = useStore()
  if (user && user.role !== 'customer') return <Empty title="You cannot order from this account" text="Seller and admin accounts cannot place orders. Log out, or use a customer account." />
  if (!bag.ready) return <Waiting on={bag} title="Your bag could not be loaded" />
  if (!bag.lines.length) return <Empty title="Nothing to check out"><Link className="btn btn-dark" to="/shop">Go to shop</Link></Empty>
  return <CheckoutForm key={user?.id || 'guest'} />
}

function CheckoutForm() {
  const { catalog, bag, user, attempt } = useStore()
  const dispatch = useDispatch()
  const go = useNavigate()
  const [unsure, setUnsure] = useState(false) // the order was sent, but no answer came
  const [code, setCode] = useState(useLocation().state?.code || '')
  const saved = user?.addresses[0]
  const form = useForm(
    { name: saved?.name || user?.name || '', email: user?.email || '', phone: saved?.phone || user?.phone || '', line: saved?.line || '', city: saved?.city || '', district: saved?.district || 'Kathmandu', method: catalog.paymentMethods[0], save: !saved },
    { name: 'required', email: 'email', phone: 'phone', line: 'required', city: 'required' },
  )
  const quote = useQuote(bag.lines, code, form.values.district)
  const q = quote.data
  // Shops without a QR of their own cannot be paid this way, so the choice disappears when no shop in the bag has one.
  const qrShops = q?.shops.filter((s) => s.qr) || []
  const methods = catalog.paymentMethods.filter((m) => m !== 'qr' || qrShops.length)
  const method = methods.includes(form.values.method) ? form.values.method : methods[0]

  const place = async (v) => {
    const address = { name: v.name, phone: v.phone, line: v.line, city: v.city, district: v.district }
    const items = toItems(bag.lines)
    setUnsure(false)
    const placed = await attempt(async () => {
      try {
        return await api.post(user ? '/orders' : '/orders/guest', { key: checkoutKey(user?.id, items), items, code: q.coupon, address, email: v.email, method, expectedTotal: q.exactTotal, ...(method === 'qr' && { qrShops: qrShops.map((s) => s.id) }) })
      } catch (e) {
        // The server names address fields "address.line"; the form just calls them "line".
        e.fields = Object.fromEntries(Object.entries(e.fields || {}).map(([name, text]) => [name.replace('address.', ''), text]))
        if (e.code === 'KEY_USED') forgetCheckoutKey()
        if (noAnswer(e)) { setUnsure(true); e.message = 'The server did not answer in time.' }
        if (e.status === 409) quote.retry() // a price, a coupon or the stock changed, so show the new total
        throw e
      }
    }, null, form)
    if (!placed) return
    forgetCheckoutKey()
    const { data } = placed
    const known = user?.addresses.some((a) => Object.keys(address).every((k) => a[k] === address[k]))
    go(`/order-placed/${data.number}`, { replace: true, state: { order: data } })
    // Both at once, so a customer who leaves quickly does not lose the address.
    await Promise.all([attempt(() => dispatch(clearBag())), user && v.save && !known && attempt(() => dispatch(saveAddress(null, address)))])
    // If this fails, the page that is already open has buttons to pay.
    if (data.payment.canPay) await attempt(() => goAndPay({ number: data.number, method, phone: user ? undefined : v.phone }))
  }

  return (
    <form onSubmit={form.submit(place)} noValidate className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        <h1 className="text-3xl">Checkout</h1>
        {DEMO && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">This is a demo shop. Nothing is delivered and nothing has to be paid, so do not enter your real name, phone or address.</p>}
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
            {methods.map((m) => (
              <label key={m} className={`flex items-center gap-2 rounded-xl border p-3 text-sm ${method === m ? 'border-ink bg-beige' : 'border-ink/15'}`}>
                <input type="radio" name="method" checked={method === m} onChange={() => form.set('method', m)} /> {METHODS[m]}
              </label>
            ))}
          </div>
          {method === 'qr' && (
            <div className="mt-4 rounded-xl bg-beige p-4 text-sm">
              <ul className="space-y-1">{q.shops.map((s) => <li key={s.id} className="flex justify-between gap-3"><span>{s.name}{!s.qr && ' (no QR: cash on delivery)'}</span><b className="whitespace-nowrap">{exactMoney(s.amount)}</b></li>)}</ul>
              <p className="mt-3">Next, we hold your items and show each shop's QR. Pay each shop and send its transaction ID within 60 minutes. The amounts include the delivery fee.</p>
            </div>
          )}
        </fieldset>
      </div>
      <Summary quote={quote} code={code} setCode={setCode}>
        <ul className="my-3 border-t border-ink/20 pt-3 text-sm">{bag.lines.map((l) => <li key={l.variant}>{l.qty} × {l.product.name} <span className="text-ink/65">({l.color}, {sizeName(l.size)})</span></li>)}</ul>
        <Submit form={form} className="w-full" disabled={!q || quote.loading || !!quote.error || q.problems.length > 0}>{method === 'cod' ? 'Place order' : method === 'qr' ? 'Place order and show QR' : `Pay with ${METHODS[method]}`}</Submit>
        {unsure && <p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">The server did not answer in time, so your order may already be saved. Press the button again to check: the same bag is never ordered twice.</p>}
        <p className="mt-3 text-xs text-ink/70">By ordering you agree to our <Link className="link" to="/terms">terms</Link> and <Link className="link" to="/delivery">returns policy</Link>.</p>
      </Summary>
    </form>
  )
}

// The order travels here with the page change, and stays there on a reload. Customers can also load it from the server.
export function Placed() {
  const { number } = useParams()
  const { user } = useStore()
  const passed = useLocation().state?.order
  const [newer, setNewer] = useState(null) // the order after a guest sent a transaction ID
  const online = passed && passed.payment.method !== 'cod' // it may have been paid since, so ask again
  const found = useApi((!passed || online) && user?.role === 'customer' ? `/orders/${encodeURIComponent(number)}` : null)
  const data = found.data || (newer ? { ...passed, ...newer } : passed)
  if (!data) return found.loading || found.error ? <Waiting on={found} title="This order could not be loaded" /> : <Empty title="Order not found" text="Track it with its number and your mobile number."><Link className="btn btn-dark" to="/track">Track an order</Link></Empty>
  const order = toBuyerOrder(data)
  const toPay = order.parts.some((p) => p.qr?.canSubmit)
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="text-center">
        <h1 className="text-3xl">{toPay ? 'Your order is saved. Pay with the QR below.' : order.payment.canPay ? 'Your order is saved. Pay to confirm it.' : 'Thank you. Your order is placed.'}</h1>
        <p className="mt-2 text-sm">Order <b>{order.id}</b>. We are sending the details to {order.email}.</p>
        {order.payment.status === 'Pay on delivery' && !order.parts.some((p) => p.qr) && <p className="mt-1 text-sm">Please keep {money(order.total)} ready{order.parts.length > 1 ? '. Each shop sends its own parcel, and you pay for each one when it arrives' : ' for the delivery person'}.</p>}
        {!user && <p className="mt-1 text-sm">Keep your order number. You need it and your mobile number to track the order.</p>}
      </div>
      <OrderCard order={order} phone={user ? undefined : order.address?.phone} onChange={user ? found.reload : setNewer} />
      <div className="flex flex-wrap justify-center gap-2">
        <Link className="btn btn-dark" to={user ? '/account/orders' : '/track'}>Track my order</Link>
        <Link className="btn btn-light" to="/shop">Continue shopping</Link>
      </div>
    </div>
  )
}
