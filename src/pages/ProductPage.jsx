import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FiColumns, FiHeart, FiRefreshCw, FiTruck } from 'react-icons/fi'
import { useStore } from '../store/store.jsx'
import * as act from '../store/actions.js'
import { Grid, Options, Price, useCatalog, useCompare, useWish } from '../components/ProductCard.jsx'
import ProductImage from '../components/ProductImage.jsx'
import { Empty, Modal, Stars } from '../components/ui.jsx'
import { average, today, uid } from '../lib/utils.js'

const chart = [['XS', '34', '27'], ['S', '36', '29'], ['M', '38', '31'], ['L', '40', '33'], ['XL', '42', '35'], ['XXL', '44', '37']]

function Gallery({ product, color }) {
  const [view, setView] = useState(0)
  const [zoom, setZoom] = useState(null)
  const views = product.images.length ? product.images.map((_, i) => i) : [0, 1, 2]
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    setZoom(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`)
  }
  return (
    <div>
      <div className="cursor-zoom-in overflow-hidden rounded-3xl bg-mist" onPointerMove={move} onPointerLeave={() => setZoom(null)}>
        <div className="p-8 transition-transform duration-200" style={{ transform: zoom ? 'scale(2)' : 'none', transformOrigin: zoom || 'center' }}>
          <ProductImage product={product} color={color} view={view} />
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {views.map((v) => <button key={v} onClick={() => setView(v)} aria-label={`Image ${v + 1}`} aria-pressed={v === view} className="w-20 rounded-xl border-2 border-transparent bg-mist p-1 aria-pressed:border-ink"><ProductImage product={product} color={color} view={v} /></button>)}
      </div>
    </div>
  )
}

export default function ProductPage() {
  const { id } = useParams()
  const product = useCatalog().find((p) => p.id === id)
  if (!product) return <Empty title="Product not found" text="It may have been removed by the seller."><Link className="btn btn-dark" to="/shop">Back to shop</Link></Empty>
  return <Details key={id} product={product} />
}

function Details({ product }) {
  const { db, run, user, toast } = useStore()
  const all = useCatalog()
  const go = useNavigate()
  const [color, setColor] = useState(product.colors[0])
  const [size, setSize] = useState('')
  const [qty, setQty] = useState(1)
  const [guide, setGuide] = useState(false)
  const [tab, setTab] = useState('Description')
  const [question, setQuestion] = useState('')
  const [review, setReview] = useState({ rating: 5, text: '' })
  const [wished, toggleWish] = useWish(product)
  const [compared, toggleCompare] = useCompare(product)
  const seller = db.sellers.find((s) => s.id === product.sellerId)
  const reviews = db.reviews.filter((r) => r.productId === product.id && !r.hidden)
  const questions = db.questions.filter((q) => q.productId === product.id)
  const bought = user && db.orders.some((o) => o.customerId === user.id && o.status === 'Delivered' && o.items.some((i) => i.productId === product.id))
  const reviewed = reviews.some((r) => r.userId === user?.id)

  useEffect(() => {
    window.scrollTo(0, 0)
    run((d) => {
      d.recent = [product.id, ...d.recent.filter((x) => x !== product.id)].slice(0, 8)
      const p = d.products.find((x) => x.id === product.id); if (p) p.views += 1
    })
  }, [product.id])

  const add = (then) => {
    if (!size) return toast('Choose a size first.', true)
    if (run((d) => act.addToCart(d, product.id, size, color, qty), then ? '' : 'Added to cart.') && then) go(then)
  }
  const ask = (e) => {
    e.preventDefault()
    if (!question.trim()) return toast('Write your question first.', true)
    run((d) => {
      d.questions.push({ id: uid('q'), productId: product.id, name: act.me(d)?.name || 'Guest', text: question, answer: '', date: today() })
      act.notify(d, product.sellerId, `New question on ${product.name}.`)
    }, 'Question sent to the seller.')
    setQuestion('')
  }
  const post = (e) => {
    e.preventDefault()
    if (!review.text.trim()) return toast('Write a few words about the product.', true)
    run((d) => { d.reviews.push({ id: uid('r'), productId: product.id, userId: user.id, name: user.name.split(' ')[0], rating: Number(review.rating), text: review.text, date: today(), reply: '', hidden: false }) }, 'Review posted.')
  }

  return (
    <>
      <p className="mb-4 text-sm text-ink/60"><Link to="/shop">Shop</Link> / <Link to={`/category/${encodeURIComponent(product.category)}`}>{product.category}</Link> / {product.sub}</p>
      <div className="grid gap-8 md:grid-cols-2">
        <Gallery product={product} color={color} />
        <div>
          <p className="text-sm text-ink/60">{product.brand}</p>
          <h1 className="text-3xl sm:text-4xl">{product.name}</h1>
          <div className="my-2"><Stars value={average(reviews)} count={reviews.length} /></div>
          <Price product={product} big />
          <Options product={product} size={size} setSize={setSize} color={color} setColor={setColor} />
          <button className="mt-2 text-sm underline" onClick={() => setGuide(true)}>Size guide</button>

          <div className="mt-5 flex items-center gap-3">
            <span className="text-sm font-medium">Quantity</span>
            <button className="btn btn-light btn-sm" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
            <span>{qty}</span>
            <button className="btn btn-light btn-sm" aria-label="Increase quantity" disabled={qty >= product.stock} onClick={() => setQty(qty + 1)}>+</button>
            <span className={`text-sm ${product.stock ? 'text-green-800' : 'text-red-700'}`}>{product.stock ? `Available (${product.stock} left)` : 'Out of Stock'}</span>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button className="btn btn-dark flex-1" disabled={!product.stock} onClick={() => add()}>Add to cart</button>
            <button className="btn btn-light flex-1" disabled={!product.stock} onClick={() => add('/checkout')}>Buy now</button>
            <button className="btn btn-light" onClick={toggleWish} aria-label="Wishlist"><FiHeart className={wished ? 'fill-red-600 text-red-600' : ''} /></button>
            <button className="btn btn-light" onClick={toggleCompare} aria-label="Compare"><FiColumns className={compared ? 'text-amber-700' : ''} /></button>
          </div>

          <div className="mt-6 space-y-3 rounded-2xl bg-mist p-4 text-sm">
            <p className="flex gap-3"><FiTruck className="mt-1 shrink-0" /><span>{product.shipping} Delivery {db.settings.feeValley} rupees in Kathmandu Valley, {db.settings.feeOutside} outside. Free above {db.settings.freeFrom}.</span></p>
            <p className="flex gap-3"><FiRefreshCw className="mt-1 shrink-0" /><span>{product.returns}</span></p>
            <p className="border-t border-ink/10 pt-3">Sold by <b>{seller.shopName}</b>, {seller.address}<br /><span className="text-ink/60">{seller.description}</span></p>
          </div>
        </div>
      </div>

      <div className="mt-10 flex gap-2 overflow-x-auto border-b border-ink/10">
        {['Description', `Reviews (${reviews.length})`, `Questions (${questions.length})`].map((t) => {
          const key = t.split(' ')[0]
          return <button key={key} onClick={() => setTab(key)} className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${tab === key ? 'border-ink font-medium' : 'border-transparent'}`}>{t}</button>
        })}
      </div>
      <div className="max-w-2xl py-5 text-sm">
        {tab === 'Description' && <>
          <p>{product.description}</p>
          <dl className="mt-3 grid grid-cols-2 gap-1">
            {[['Material', product.fabric], ['Gender', product.gender], ['SKU', product.sku]].map(([k, v]) => <div key={k} className="contents"><dt className="text-ink/60">{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </>}
        {tab === 'Reviews' && <>
          {!reviews.length && <p>No reviews yet.</p>}
          {reviews.map((r) => (
            <div key={r.id} className="border-b border-ink/10 py-3">
              <p><Stars value={r.rating} /> <b>{r.name}</b> <span className="text-ink/50">{r.date}</span></p>
              <p>{r.text}</p>
              {r.reply && <p className="mt-1 rounded-lg bg-mist p-2">Seller: {r.reply}</p>}
            </div>
          ))}
          {bought && !reviewed ? (
            <form onSubmit={post} className="mt-4 space-y-2">
              <select className="input !w-auto" aria-label="Rating" value={review.rating} onChange={(e) => setReview({ ...review, rating: e.target.value })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
              <textarea className="input" rows="3" aria-label="Review" value={review.text} onChange={(e) => setReview({ ...review, text: e.target.value })} placeholder="How was it?" />
              <button className="btn btn-dark">Post review</button>
            </form>
          ) : !reviewed && <p className="mt-3 text-ink/60">You can review this after your order of it is delivered.</p>}
        </>}
        {tab === 'Questions' && <>
          {questions.map((q) => <div key={q.id} className="border-b border-ink/10 py-3"><p><b>Q:</b> {q.text} <span className="text-ink/50">({q.name})</span></p><p><b>A:</b> {q.answer || 'Waiting for the seller.'}</p></div>)}
          <form onSubmit={ask} className="mt-4 flex gap-2"><input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask the seller a question" aria-label="Question" /><button className="btn btn-dark">Ask</button></form>
        </>}
      </div>

      <h2 className="mt-8 mb-4 text-2xl">Related products</h2>
      <Grid products={all.filter((p) => p.id !== product.id && (p.category === product.category || p.sub === product.sub)).slice(0, 4)} />

      {guide && (
        <Modal title="Size guide" onClose={() => setGuide(false)}>
          <table className="w-full text-center text-sm"><thead className="bg-mist"><tr><th className="p-2">Size</th><th>Chest (inches)</th><th>Waist (inches)</th></tr></thead>
            <tbody>{chart.map((r) => <tr key={r[0]} className="border-b border-ink/10">{r.map((c) => <td key={c} className="p-2">{c}</td>)}</tr>)}</tbody></table>
          <p className="mt-3 text-xs text-ink/60">General guide for tops and bottoms. Ask the seller about shoes and fitted items.</p>
        </Modal>
      )}
    </>
  )
}
