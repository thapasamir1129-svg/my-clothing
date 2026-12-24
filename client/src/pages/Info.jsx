import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../lib/useApi.js'
import { toProduct } from '../features/catalog/catalogSlice.js'
import Waiting from '../components/Waiting.jsx'
import { useStore } from '../store/store.jsx'
import * as act from '../store/actions.js'
import { Badge, Empty, Field, Submit, useForm } from '../components/ui.jsx'
import { Price } from '../components/ProductCard.jsx'
import ProductImage from '../components/ProductImage.jsx'
import SizeGuide from '../components/SizeGuide.jsx'
import { Track } from './Account.jsx'
import { money, niceDate, today, uid } from '../lib/utils.js'

const faq = [
  ['How long does delivery take?', 'Sellers usually ship within 2 working days. Delivery time depends on your district.'],
  ['Which payment methods are there?', 'Cash on Delivery, eSewa, Khalti, mobile banking and QR. In this demo no real money moves.'],
  ['Can I return an item?', 'Yes, within 7 days if it is unused and still has its tags. Open My orders and choose Return or exchange. If you ordered as a guest, contact us with your order number.'],
  ['Do I need an account to order?', 'No. You can check out as a guest and track the order with its number and your mobile number.'],
  ['How do I find my size?', 'Every product has a size guide next to the sizes. If you are unsure, ask the seller under Questions.'],
  ['How do I sell here?', 'Choose Become a Seller, fill in the four steps and wait for admin approval.'],
]
const pages = {
  about: ['About us', ['MY CLOTHING is a marketplace that brings independent clothing sellers together in one place.', 'This is a frontend prototype with sample shops, brands and products.']],
  privacy: ['Privacy policy', ['This demo keeps everything in your own browser. Nothing is sent to a server.', 'Do not enter real passwords, PAN numbers, bank details or documents.', 'This is sample text. Get it reviewed before a real launch.']],
  terms: ['Terms and conditions', ['Sellers must give accurate product details and ship accepted orders.', 'Buyers can cancel before an order is processed and can request a return after delivery.', 'This is sample text and not a legal agreement.']],
}

export function Page({ id }) {
  const [title, text] = pages[id]
  return <article className="mx-auto max-w-2xl"><h1 className="mb-4 text-4xl">{title}</h1>{text.map((t) => <p key={t} className="mb-3">{t}</p>)}</article>
}

export function Faq() {
  return (
    <div className="mx-auto max-w-2xl"><h1 className="mb-4 text-4xl">FAQ</h1>
      {faq.map(([q, a]) => <details key={q} className="border-b border-ink/10 py-3"><summary className="font-medium">{q}</summary><p className="mt-2 text-sm">{a}</p></details>)}
    </div>
  )
}

export function Contact() {
  const { user, run } = useStore()
  const blank = { from: user?.name || '', email: user?.email || '', subject: '', text: '' }
  const form = useForm(blank, { from: 'required', email: 'email', subject: 'required', text: 'required' })
  const send = (v) => {
    run((d) => { d.complaints.unshift({ ...v, id: uid('t'), userId: d.session, status: 'Open', reply: '', date: today() }); act.notify(d, 'admin', `New message: ${v.subject}`) }, 'Message sent.')
    form.setValues(blank)
  }
  return (
    <form noValidate onSubmit={form.submit(send)} className="card mx-auto max-w-xl space-y-3">
      <h1 className="text-3xl">Contact us</h1>
      <Field form={form} name="from" label="Name" /><Field form={form} name="email" label="Email" type="email" />
      <Field form={form} name="subject" label="Subject" /><Field form={form} name="text" label="Message" rows={4} />
      <Submit form={form}>Send message</Submit>
    </form>
  )
}

export function Compare() {
  const { db, run } = useStore()
  const found = useApi(db.compare.length ? '/products' : null, { ids: db.compare.join(), limit: 100 })
  if (db.compare.length && !found.data) return <Waiting on={found} />
  const products = (found.data || []).filter((p) => db.compare.includes(p.id)).map(toProduct)
  if (!products.length) return <Empty title="Nothing to compare" text="Use the compare button on up to 3 products."><Link className="btn btn-dark" to="/shop">Browse products</Link></Empty>
  const rows = [['Price', (p) => <Price product={p} />], ['Brand', (p) => p.brand], ['Material', (p) => p.fabric], ['Sizes', (p) => p.sizes.join(', ')], ['Colours', (p) => p.colors.join(', ')], ['Stock', (p) => p.stock || 'Out of stock']]
  return (
    <>
      <h1 className="mb-4 text-3xl">Compare products</h1>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <thead><tr><th />{products.map((p) => <th key={p.id} className="p-3 align-top"><div className="w-32 rounded-xl bg-mist p-2"><ProductImage product={p} /></div><Link to={`/product/${p.slug}`} className="link">{p.name}</Link><br /><button className="text-xs text-red-700" onClick={() => run((d) => { d.compare = d.compare.filter((x) => x !== p.id) })}>Remove</button></th>)}</tr></thead>
          <tbody>{rows.map(([label, get]) => <tr key={label} className="border-t border-ink/10"><th className="p-3 font-medium">{label}</th>{products.map((p) => <td key={p.id} className="p-3">{get(p)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </>
  )
}

export function Delivery() {
  const { feeValley, feeOutside, freeFrom, supportEmail } = useStore().db.settings
  return (
    <article className="mx-auto max-w-2xl space-y-3">
      <h1 className="text-4xl">Delivery and returns</h1>
      <h2 className="pt-4 text-2xl">Delivery</h2>
      <dl className="divide-y divide-ink/10 rounded-2xl border border-ink/10 px-5">
        {[['Kathmandu, Lalitpur and Bhaktapur', money(feeValley)], ['All other districts', money(feeOutside)], [`Orders of ${money(freeFrom)} or more`, 'Free']].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-3"><dt>{k}</dt><dd className="font-medium whitespace-nowrap">{v}</dd></div>)}
      </dl>
      <p>Sellers usually ship within 2 working days. If you order from more than one shop, the items can arrive separately, but you pay for delivery once.</p>
      <p><Link className="link" to="/track">Track an order</Link></p>
      <h2 className="pt-4 text-2xl">Returns and exchanges</h2>
      <p>You can return or exchange most items within 7 days of delivery if they are unused and still have their tags. The product page shows the exact policy for each item.</p>
      <ol className="list-decimal space-y-1 pl-5"><li>Open <Link className="link" to="/account/orders">My orders</Link>.</li><li>Choose Return or exchange on the delivered order and tell us why.</li><li>Follow the request under Returns and exchanges in your account.</li></ol>
      <p>Ordered as a guest? <Link className="link" to="/contact">Contact us</Link> with your order number, or write to {supportEmail}.</p>
      <h2 className="pt-4 text-2xl">Cancelling</h2>
      <p>You can cancel from My orders until the seller starts processing the order.</p>
    </article>
  )
}

export function Sizes() {
  return <article className="mx-auto max-w-2xl"><h1 className="mb-6 text-4xl">Size guide</h1><SizeGuide /></article>
}

export function TrackOrder() {
  const { db } = useStore()
  const [found, setFound] = useState(null)
  const form = useForm({ id: '', phone: '' }, { id: 'required', phone: 'phone' })
  const order = found && act.findOrder(db, found.id, found.phone)
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="text-3xl">Track an order</h1>
      <form noValidate className="card space-y-3" onSubmit={form.submit(setFound)}>
        <Field form={form} name="id" label="Order number" placeholder="MC-1001" />
        <Field form={form} name="phone" label="Mobile number on the order" type="tel" autoComplete="tel-national" />
        <Submit form={form}>Track order</Submit>
      </form>
      {found && !order && <p role="alert" className="text-sm text-red-700">No order matches that number and mobile number. Check both and try again.</p>}
      {order && (
        <section className="card" aria-live="polite">
          <div className="mb-3 flex flex-wrap justify-between gap-2"><h2 className="text-xl">{order.id}</h2><span className="text-sm">{niceDate(order.date)} · {money(order.total)} · <Badge>{order.payment.status}</Badge></span></div>
          <ul className="mb-4 text-sm">{order.items.map((i) => <li key={i.productId + i.size + i.color}>{i.qty} × {i.name}, {i.color}, {i.size}</li>)}</ul>
          <Track order={order} />
        </section>
      )}
    </div>
  )
}
