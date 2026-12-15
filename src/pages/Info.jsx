import { Link } from 'react-router-dom'
import { useStore } from '../store/store.jsx'
import * as act from '../store/actions.js'
import { Empty, Field, Submit, useForm } from '../components/ui.jsx'
import { useCatalog, Price } from '../components/ProductCard.jsx'
import ProductImage from '../components/ProductImage.jsx'
import { today, uid } from '../lib/utils.js'

const faq = [
  ['How long does delivery take?', 'Sellers usually ship within 2 working days. Delivery time depends on your district.'],
  ['Which payment methods are there?', 'Cash on Delivery, eSewa, Khalti, mobile banking and QR. In this demo no real money moves.'],
  ['Can I return an item?', 'Open My orders and choose Return or exchange on a delivered order.'],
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
  const products = useCatalog().filter((p) => db.compare.includes(p.id))
  if (!products.length) return <Empty title="Nothing to compare" text="Use the compare button on up to 3 products."><Link className="btn btn-dark" to="/shop">Browse products</Link></Empty>
  const rows = [['Price', (p) => <Price product={p} />], ['Brand', (p) => p.brand], ['Material', (p) => p.fabric], ['Sizes', (p) => p.sizes.join(', ')], ['Colours', (p) => p.colors.join(', ')], ['Stock', (p) => p.stock || 'Out of stock']]
  return (
    <>
      <h1 className="mb-4 text-3xl">Compare products</h1>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <thead><tr><th />{products.map((p) => <th key={p.id} className="p-3 align-top"><div className="w-32 rounded-xl bg-mist p-2"><ProductImage product={p} /></div><Link to={`/product/${p.id}`} className="underline">{p.name}</Link><br /><button className="text-xs text-red-700" onClick={() => run((d) => { d.compare = d.compare.filter((x) => x !== p.id) })}>Remove</button></th>)}</tr></thead>
          <tbody>{rows.map(([label, get]) => <tr key={label} className="border-t border-ink/10"><th className="p-3 font-medium">{label}</th>{products.map((p) => <td key={p.id} className="p-3">{get(p)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </>
  )
}
