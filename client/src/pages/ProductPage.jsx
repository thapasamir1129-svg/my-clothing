import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FiColumns, FiHeart, FiRefreshCw, FiTruck } from 'react-icons/fi'
import { toProduct } from '../features/catalog/catalogSlice.js'
import { useApi } from '../lib/useApi.js'
import Waiting from '../components/Waiting.jsx'
import { useStore } from '../store/store.jsx'
import { api } from '../api/client.js'
import { day } from '../features/orders/orders.js'
import { recent } from '../lib/browserList.js'
import { Grid, Options, Price, useBuy, useCompare, useWish } from '../components/ProductCard.jsx'
import ProductImage from '../components/ProductImage.jsx'
import SizeGuide, { hasSizes } from '../components/SizeGuide.jsx'
import { Empty, Modal, Stars, useTitle } from '../components/ui.jsx'
import { average, finalPrice, money, niceDate } from '../lib/utils.js'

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
      <div className="cursor-zoom-in overflow-hidden rounded-3xl bg-mist" onPointerMove={(e) => e.pointerType === 'mouse' && move(e)} onPointerLeave={() => setZoom(null)}>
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
  const found = useApi(`/products/${encodeURIComponent(id)}`)
  if (!found.data && found.error?.status !== 404) return <Waiting on={found} title="This product could not be loaded" />
  if (!found.data) return <Empty title="Product not found" text="It may have been removed by the seller."><Link className="btn btn-dark" to="/shop">Back to shop</Link></Empty>
  return <Details key={found.data.id} product={toProduct(found.data)} />
}

function Details({ product }) {
  const { catalog, user, toast, attempt } = useStore()
  useTitle(product.name)
  const similar = useApi('/products', { category: product.category, inStock: 1, limit: 5 }).data || []
  const go = useNavigate()
  const buy = useBuy(product)
  const { color, stock } = buy
  const buttons = useRef(null)
  const [stuck, setStuck] = useState(false)
  const [qty, setQty] = useState(1)
  useEffect(() => { setQty((n) => Math.max(1, Math.min(n, stock))) }, [stock])
  const [guide, setGuide] = useState(false)
  const [tab, setTab] = useState('Details')
  const [question, setQuestion] = useState('')
  const [review, setReview] = useState({ rating: 5, text: '' })
  const [wished, toggleWish] = useWish(product)
  const [compared, toggleCompare] = useCompare(product)
  const { seller } = product
  const opinions = useApi(`/products/${product.id}/opinions`)
  const { reviews = [], questions = [] } = opinions.data || {}
  const customer = user?.role === 'customer'
  const mine = useApi(customer ? `/products/${product.id}/mine` : null)
  const own = mine.data || {}
  const { waiting } = own
  const [sending, setSending] = useState(false)
  const submit = async (request, message) => { setSending(true); const done = await attempt(request, message); setSending(false); return done }

  useEffect(() => { recent.set([product.id, ...recent.get().filter((x) => x !== product.id)]) }, [product.id])

  // On phones, a buy bar appears once the main buttons have scrolled away.
  useEffect(() => {
    const watch = new IntersectionObserver((list) => setStuck(!list.at(-1).isIntersecting), { rootMargin: '0px 0px 100000px 0px' }) // the margin makes only "above the screen" count as gone
    watch.observe(buttons.current)
    return () => watch.disconnect()
  }, [])

  const add = async (then) => {
    if (!(await buy.add(qty, !then))) document.getElementById('size-options')?.scrollIntoView({ block: 'center' })
    else if (then) go(then)
  }
  const related = similar.filter((p) => p.id !== product.id).map(toProduct)
  const ask = async (e) => {
    e.preventDefault()
    if (!customer) return toast('Log in as a customer to ask the seller.', true)
    if (!question.trim()) return toast('Write your question first.', true)
    if (await submit(() => api.post(`/products/${product.id}/questions`, { text: question }), 'Question sent. It shows here once the seller answers.')) setQuestion('')
  }
  const post = async (e) => {
    e.preventDefault()
    if (!review.text.trim()) return toast('Write a few words about the product.', true)
    if (await submit(() => api.post(`/products/${product.id}/reviews`, { rating: Number(review.rating), text: review.text }), 'Review posted.')) { opinions.reload(); mine.reload() }
  }
  const wait = async () => {
    if (!customer) return toast('Log in as a customer and we will tell you when it is back.', true)
    if (await submit(() => api.put(`/products/${product.id}/waiting`), 'We will tell you in your notifications when it is back.')) mine.reload()
  }

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-ink/70"><Link className="link" to="/shop">Shop</Link> / <Link className="link" to={`/category/${encodeURIComponent(product.category)}`}>{product.category}</Link> / <Link className="link" to={`/category/${encodeURIComponent(product.category)}?sub=${encodeURIComponent(product.sub)}`}>{product.sub}</Link></nav>
      <div className="grid gap-8 md:grid-cols-2">
        <Gallery product={product} color={color} />
        <div>
          <Link to={`/shop?brand=${encodeURIComponent(product.brand)}`} className="link text-sm">{product.brand}</Link>
          <h1 className="text-3xl sm:text-4xl">{product.name}</h1>
          {reviews.length > 0 && <button className="my-2 block" onClick={() => { setTab('Reviews'); document.getElementById('details').scrollIntoView() }}><Stars value={average(reviews)} count={reviews.length} /></button>}
          <Price product={product} big />
          <p className="mt-3 text-ink/80">{product.description}</p>
          <Options product={product} {...buy}>{hasSizes(product) && <button className="link" onClick={() => setGuide(true)}>Size guide</button>}</Options>
          {product.fit && <p className="mt-3 text-sm text-ink/70">{product.fit}</p>}

          <div className="mt-5 flex items-center gap-3">
            <span className="text-sm font-medium">Quantity</span>
            <button className="btn btn-light btn-sm" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
            <span>{qty}</span>
            <button className="btn btn-light btn-sm" aria-label="Increase quantity" disabled={qty >= stock} onClick={() => setQty(qty + 1)}>+</button>
            <span className={`text-sm ${stock > 5 ? 'text-green-800' : 'text-red-700'}`}>{!stock ? 'Sold out' : stock <= 5 ? `Only ${stock} left` : 'In stock'}</span>
          </div>
          <div ref={buttons} className="mt-5 flex flex-wrap gap-2">
            {product.stock ? <>
              <button className="btn btn-dark min-h-12 flex-1 basis-full sm:basis-0" disabled={buy.busy} onClick={() => add()}>Add to bag</button>
              <button className="btn btn-light min-h-12 flex-1 whitespace-nowrap" disabled={buy.busy} onClick={() => add('/checkout')}>Buy now</button>
            </> : <button className="btn btn-dark min-h-12 flex-1" disabled={waiting} onClick={wait}>{waiting ? 'We will tell you when it is back' : 'Tell me when it is back'}</button>}
            <button className="btn btn-light" onClick={toggleWish} aria-label="Wishlist"><FiHeart className={wished ? 'fill-red-600 text-red-600' : ''} /></button>
            <button className="btn btn-light" onClick={toggleCompare} aria-label="Compare"><FiColumns className={compared ? 'text-amber-700' : ''} /></button>
          </div>

          <div className="mt-6 space-y-3 rounded-2xl bg-mist p-4 text-sm">
            <p className="flex gap-3"><FiTruck className="mt-1 shrink-0" /><span>{product.shipping} Delivery costs {money(catalog.settings.feeValley)} in Kathmandu Valley and {money(catalog.settings.feeOutside)} elsewhere.{catalog.settings.freeFrom > 0 && ` It is free on orders of ${money(catalog.settings.freeFrom)} or more.`}</span></p>
            <p className="flex gap-3"><FiRefreshCw className="mt-1 shrink-0" /><span>{product.returns} <Link className="link" to="/delivery">Delivery and returns</Link></span></p>
            <p className="border-t border-ink/10 pt-3">Sold by <Link className="link font-bold" to={`/shop?shop=${seller.slug}`}>{seller.shopName}</Link>, {seller.address}<br /><span className="text-ink/60">{seller.description}</span></p>
          </div>
        </div>
      </div>

      <div id="details" className="mt-10 flex gap-2 overflow-x-auto border-b border-ink/10">
        {['Details', `Reviews (${reviews.length})`, `Questions (${questions.length})`].map((t) => {
          const key = t.split(' ')[0]
          return <button key={key} onClick={() => setTab(key)} className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${tab === key ? 'border-ink font-medium' : 'border-transparent'}`}>{t}</button>
        })}
      </div>
      <div className="max-w-2xl py-5 text-sm">
        {tab === 'Details' && <>
          <dl className="grid grid-cols-[7rem_1fr] gap-x-4 gap-y-3">
            {[['Material', product.fabric], ['Care', product.care], ['Fit', product.fit], ['For', product.gender], ['SKU', product.sku]].filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-ink/60">{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </>}
        {tab === 'Reviews' && <>
          {!reviews.length ? <p>No reviews yet.</p> : (
            <div className="mb-4 flex flex-wrap items-center gap-6 rounded-2xl bg-mist p-4">
              <p className="text-center"><span className="font-display text-4xl">{average(reviews).toFixed(1)}</span><br />out of 5</p>
              <ul className="min-w-48 flex-1 space-y-1">{[5, 4, 3, 2, 1].map((n) => { const c = reviews.filter((r) => r.rating === n).length; return <li key={n} className="flex items-center gap-2 text-xs"><span className="w-10">{n} star</span><span className="h-1.5 flex-1 rounded-full bg-ink/10"><span className="block h-1.5 rounded-full bg-amber-500" style={{ width: `${(c / reviews.length) * 100}%` }} /></span><span className="w-4 text-right">{c}</span></li> })}</ul>
            </div>
          )}
          {reviews.map((r) => (
            <div key={r.id} className="border-b border-ink/10 py-3">
              <p><Stars value={r.rating} /> <b>{r.name}</b> <span className="text-ink/65">{niceDate(day(r.createdAt))} · Bought here</span></p>
              <p>{r.text}</p>
              {r.reply && <p className="mt-1 rounded-lg bg-mist p-2">Seller: {r.reply}</p>}
            </div>
          ))}
          {own.canReview ? (
            <form onSubmit={post} className="mt-4 space-y-2">
              <select className="input !w-auto" aria-label="Rating" value={review.rating} onChange={(e) => setReview({ ...review, rating: e.target.value })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
              <textarea className="input" rows="3" aria-label="Review" value={review.text} onChange={(e) => setReview({ ...review, text: e.target.value })} placeholder="How was it?" />
              <button className="btn btn-dark" disabled={sending}>Post review</button>
            </form>
          ) : !own.reviewed && <p className="mt-3 text-ink/60">You can review this after your order of it is delivered.</p>}
        </>}
        {tab === 'Questions' && <>
          {questions.map((q) => <div key={q.id} className="border-b border-ink/10 py-3"><p><b>Q:</b> {q.text} <span className="text-ink/65">({q.name})</span></p><p><b>A:</b> {q.answer}</p></div>)}
          {!questions.length && <p>No answered questions yet.</p>}
          <form onSubmit={ask} className="mt-4 flex gap-2"><input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask the seller a question" aria-label="Question" /><button className="btn btn-dark" disabled={sending}>Ask</button></form>
        </>}
      </div>

      {related.length > 0 && <><h2 className="mt-8 mb-4 text-2xl">You may also like</h2><Grid products={related.slice(0, 4)} /></>}

      {stuck && product.stock > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-3 border-t border-ink/10 bg-white px-4 py-3 md:hidden">
          <div className="min-w-0 flex-1 text-sm"><p className="truncate">{product.name}</p><p className="font-semibold">{money(finalPrice(product))}</p></div>
          <button className="btn btn-dark" onClick={() => add()}>{buy.size ? 'Add to bag' : 'Choose a size'}</button>
        </div>
      )}

      {guide && (
        <Modal title="Size guide" onClose={() => setGuide(false)}>
          <SizeGuide product={product} />
        </Modal>
      )}
    </>
  )
}
