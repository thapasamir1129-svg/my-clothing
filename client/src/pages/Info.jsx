import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../lib/useApi.js'
import { toProduct } from '../features/catalog/catalogSlice.js'
import Waiting from '../components/Waiting.jsx'
import { useStore } from '../store/store.jsx'
import { api } from '../api/client.js'
import OrderCard from '../components/OrderCard.jsx'
import { METHODS, toBuyerOrder } from '../features/orders/orders.js'
import { compare, useBrowserList } from '../lib/browserList.js'
import { Empty, Field, Submit, useForm } from '../components/ui.jsx'
import Messages from '../components/Messages.jsx'
import { Price } from '../components/ProductCard.jsx'
import ProductImage from '../components/ProductImage.jsx'
import SizeGuide from '../components/SizeGuide.jsx'
import { money } from '../lib/utils.js'
import { DEMO } from '../lib/live.js'

const faq = [
  ['How long does delivery take?', 'Sellers usually ship within 2 working days. Delivery time depends on your district.'],
  ['Which payment methods are there?', ''], // written from the methods that are switched on
  ['Can I return an item?', 'Yes, within 7 days if it is unused and still has its tags. Open My orders and choose Return or exchange. If you ordered as a guest, contact us with your order number.'],
  ['Do I need an account to order?', 'No. You can check out as a guest and track the order with its number and your mobile number.'],
  ['How do I find my size?', 'Every product has a size guide next to the sizes. If you are unsure, ask the seller under Questions.'],
  ['How do I sell here?', 'Choose Sell with us, fill in the four steps of Register as Seller and wait for admin approval.'],
]
const pages = {
  about: ['About us', ['MY CLOTHING is a marketplace that brings independent clothing sellers together in one place.', ...(DEMO ? ['This is a demo project with sample shops, brands and products.'] : [])]],
  privacy: ['Privacy policy', ['Your account, bag, wishlist, addresses, orders, reviews and messages are kept on our server. The products you looked at or compare stay in your own browser.', 'Do not enter real passwords, PAN numbers, bank details or documents.', 'This is sample text. Get it reviewed before a real launch.']],
  terms: ['Terms and conditions', ['Sellers must give accurate product details and ship accepted orders.', 'Buyers can cancel before an order is processed and can request a return after delivery.', 'This is sample text and not a legal agreement.']],
}

export function Page({ id }) {
  const [title, text] = pages[id]
  return <article className="mx-auto max-w-2xl"><h1 className="mb-4 text-4xl">{title}</h1>{text.map((t) => <p key={t} className="mb-3">{t}</p>)}</article>
}

export function Faq() {
  const { paymentMethods } = useStore().catalog
  const names = paymentMethods.map((m) => METHODS[m])
  const has = (...some) => some.some((m) => paymentMethods.includes(m))
  const methods = `${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}.${has('esewa', 'khalti') ? ' Pay an eSewa or Khalti order within 30 minutes, or it is cancelled.' : ''}${has('qr') ? " With a seller's QR you pay the shop directly and send the transaction ID within 60 minutes. The shop then checks and confirms your payment. Shops without a QR are paid on delivery." : ''}`
  return (
    <div className="mx-auto max-w-2xl"><h1 className="mb-4 text-4xl">FAQ</h1>
      {faq.map(([q, a]) => <details key={q} className="border-b border-ink/10 py-3"><summary className="font-medium">{q}</summary><p className="mt-2 text-sm">{a || methods}</p></details>)}
    </div>
  )
}

export const Contact = () => <><h1 className="mb-4 text-center text-4xl">Contact us</h1><Messages title="Send us a message" /></>

export function Compare() {
  const ids = useBrowserList(compare)
  const found = useApi(ids.length ? '/products' : null, { ids: ids.join(), limit: 100 })
  if (ids.length && !found.data) return <Waiting on={found} />
  const products = (found.data || []).filter((p) => ids.includes(p.id)).map(toProduct)
  if (!products.length) return <Empty title="Nothing to compare" text="Use the compare button on up to 3 products."><Link className="btn btn-dark" to="/shop">Browse products</Link></Empty>
  const rows = [['Price', (p) => <Price product={p} />], ['Brand', (p) => p.brand], ['Material', (p) => p.fabric], ['Sizes', (p) => p.sizes.join(', ')], ['Colours', (p) => p.colors.join(', ')], ['Stock', (p) => p.stock || 'Out of stock']]
  return (
    <>
      <h1 className="mb-4 text-3xl">Compare products</h1>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <thead><tr><th />{products.map((p) => <th key={p.id} className="p-3 align-top"><div className="w-32 rounded-xl bg-mist p-2"><ProductImage product={p} /></div><Link to={`/product/${p.slug}`} className="link">{p.name}</Link><br /><button className="text-xs text-red-700" onClick={() => compare.set(ids.filter((x) => x !== p.id))}>Remove</button></th>)}</tr></thead>
          <tbody>{rows.map(([label, get]) => <tr key={label} className="border-t border-ink/10"><th className="p-3 font-medium">{label}</th>{products.map((p) => <td key={p.id} className="p-3">{get(p)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </>
  )
}

export function Delivery() {
  const { feeValley, feeOutside, freeFrom, supportEmail } = useStore().catalog.settings
  return (
    <article className="mx-auto max-w-2xl space-y-3">
      <h1 className="text-4xl">Delivery and returns</h1>
      <h2 className="pt-4 text-2xl">Delivery</h2>
      <dl className="divide-y divide-ink/10 rounded-2xl border border-ink/10 px-5">
        {[['Kathmandu, Lalitpur and Bhaktapur', money(feeValley)], ['All other districts', money(feeOutside)], [freeFrom > 0 && `Orders of ${money(freeFrom)} or more`, 'Free']].filter(([k]) => k).map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-3"><dt>{k}</dt><dd className="font-medium whitespace-nowrap">{v}</dd></div>)}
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
  const { attempt } = useStore()
  const [order, setOrder] = useState(null)
  const form = useForm({ number: '', phone: '' }, { number: 'required', phone: 'phone' })
  const [phone, setPhone] = useState('')
  const find = async (v) => { setOrder(null); setPhone(v.phone); setOrder((await attempt(() => api.post('/orders/track', v), null, form)).data || null) }
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-3xl">Track an order</h1>
      <form noValidate className="card space-y-3" onSubmit={form.submit(find)}>
        <Field form={form} name="number" label="Order number" placeholder="MC-10001" />
        <Field form={form} name="phone" label="Mobile number on the order" type="tel" autoComplete="tel-national" />
        <Submit form={form}>Track order</Submit>
      </form>
      <div aria-live="polite">{order && <OrderCard order={toBuyerOrder(order)} phone={phone} onChange={setOrder} />}</div>
    </div>
  )
}
