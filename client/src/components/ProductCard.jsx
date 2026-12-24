import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FiColumns, FiHeart, FiShoppingBag } from 'react-icons/fi'
import { useDispatch } from 'react-redux'
import { addToBag, setWish } from '../features/shopping/shoppingSlice.js'
import { useStore } from '../store/store.jsx'
import * as act from '../store/actions.js'
import { average, finalPrice, money, offPct } from '../lib/utils.js'
import { COLORS } from '../data/seed.js'
import ProductImage from './ProductImage.jsx'
import { Modal, Stars } from './ui.jsx'

export const Price = ({ product, big }) => (
  <p className={`flex flex-wrap items-baseline gap-x-2 ${big ? 'text-2xl' : 'text-sm'}`}>
    <span className="font-semibold">{money(finalPrice(product))}</span>
    {offPct(product) > 0 && <>
      <s className="text-ink/65"><span className="sr-only">Was </span>{money(product.price)}</s>
      <span className="text-red-700">{offPct(product)}% off</span>
    </>}
  </p>
)

export const sizeName = (s) => (s === 'Free' ? 'One size' : s)

export function Options({ product, size, setSize, color, setColor, error, children }) {
  return (
    <>
      <p className="mt-5 mb-2 text-sm font-medium">Colour: <span className="font-normal">{color}</span></p>
      <div className="flex flex-wrap gap-1.5">
        {product.colors.map((c) => (
          <button type="button" key={c} onClick={() => setColor(c)} aria-label={c} aria-pressed={c === color} className="rounded-full border-2 border-transparent p-0.5 aria-pressed:border-ink">
            <span className="block size-8 rounded-full border border-ink/20" style={{ background: COLORS[c] }} />
          </button>
        ))}
      </div>
      <div className="mt-5 mb-2 flex items-center justify-between gap-3 text-sm">
        <p className="font-medium">Size{size && <>: <span className="font-normal">{sizeName(size)}</span></>}</p>{children}
      </div>
      <div className="flex flex-wrap gap-2" id="size-options">
        {product.sizes.map((s) => {
          const gone = !act.stockOf(product, color, s)
          return <button type="button" key={s} onClick={() => setSize(s)} aria-pressed={s === size} disabled={gone} aria-label={gone ? `${sizeName(s)}, sold out in ${color}` : undefined} className="chip disabled:cursor-not-allowed disabled:line-through disabled:opacity-40">{sizeName(s)}</button>
        })}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </>
  )
}

// Choosing options and adding to the bag. The size is never guessed, unless there is only one.
export function useBuy(product) {
  const { attempt, setBagOpen } = useStore()
  const dispatch = useDispatch()
  const [busy, setBusy] = useState(false)
  const [size, setSize] = useState(product.sizes.length === 1 ? product.sizes[0] : '')
  const [color, setColor] = useState(product.colors[0])
  const [error, setError] = useState('')
  const add = async (qty = 1, open = true) => {
    if (!size) { setError('Choose a size first.'); return false }
    setBusy(true)
    const added = await attempt(() => dispatch(addToBag(product, act.variantOf(product, color, size).id, qty)))
    setBusy(false)
    if (added && open) setBagOpen(true)
    return added
  }
  // Changing colour clears a size that colour does not have.
  const pickColor = (c) => { setColor(c); if (size && product.sizes.length > 1 && !act.stockOf(product, c, size)) setSize('') }
  return { size, color, error, stock: size ? act.stockOf(product, color, size) : product.stock, setColor: pickColor, setSize: (s) => { setSize(s); setError('') }, add, busy }
}

export function useWish(product) {
  const { user, toast, attempt } = useStore()
  const dispatch = useDispatch()
  const wished = !!user?.wishlist.includes(product.id)
  const toggle = () => (user?.role !== 'customer' ? toast('Log in as a customer to use the wishlist.', true)
    : attempt(() => dispatch(setWish(product.id, !wished)), wished ? 'Removed from wishlist.' : 'Saved to wishlist.'))
  return [wished, toggle]
}

export function useCompare(product) {
  const { db, run } = useStore()
  const on = db.compare.includes(product.id)
  const toggle = () => run((d) => {
    if (on) d.compare = d.compare.filter((x) => x !== product.id)
    else if (d.compare.length >= 3) throw new Error('You can compare up to 3 products.')
    else d.compare.push(product.id)
  }, on ? 'Removed from comparison.' : 'Added to comparison.')
  return [on, toggle]
}

function QuickView({ product, onClose }) {
  const buy = useBuy(product)
  return (
    <Modal title={product.name} onClose={onClose} wide>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="self-start rounded-2xl bg-mist p-6"><ProductImage product={product} color={buy.color} className="mx-auto max-w-56 sm:max-w-none" /></div>
        <div>
          <Price product={product} big />
          <p className="mt-2 text-sm text-ink/70">{product.description}</p>
          <Options product={product} {...buy} />
          <div className="mt-6 flex flex-wrap gap-2">
            <button className="btn btn-dark flex-1" disabled={!product.stock || buy.busy} onClick={async () => { if (await buy.add(1, false)) onClose(true) }}>{product.stock ? 'Add to bag' : 'Sold out'}</button>
            <Link className="btn btn-light" to={`/product/${product.slug}`} onClick={() => onClose()}>Full details</Link>
          </div>
        </div>
      </div>
    </Modal>
  )
}

export default function ProductCard({ product, list }) {
  const { db, setBagOpen } = useStore()
  const [quick, setQuick] = useState(false)
  const [color, setColor] = useState(product.colors[0])
  const [wished, toggleWish] = useWish(product)
  const [compared, toggleCompare] = useCompare(product)
  const reviews = db.reviews.filter((r) => r.productId === product.id && !r.hidden)
  const tag = !product.stock ? 'Sold out' : offPct(product) > 0 ? `${offPct(product)}% off` : ''
  const close = (added) => { setQuick(false); if (added === true) setBagOpen(true) }
  return (
    <article className={`group flex ${list ? 'gap-4 rounded-2xl border border-ink/10 p-3' : 'flex-col'}`}>
      <div className={`relative overflow-hidden rounded-2xl bg-mist ${list ? 'w-28 shrink-0 self-start sm:w-44' : ''}`}>
        <Link to={`/product/${product.slug}`} tabIndex={-1} aria-hidden="true" className={`block p-5 ${product.stock ? '' : 'opacity-50'}`}>
          <ProductImage product={product} color={color} className="transition duration-500 group-hover:scale-105" />
        </Link>
        {!list && <button className="absolute top-2 right-2 grid size-10 place-items-center rounded-full bg-white/90 hover:bg-beige" onClick={toggleWish} aria-label={`Save ${product.name} to wishlist`} aria-pressed={wished}><FiHeart className={wished ? 'fill-red-600 text-red-600' : ''} /></button>}
        {tag && <span className={`absolute top-3 left-3 rounded-full px-2.5 py-0.5 text-xs font-medium ${product.stock ? 'bg-red-700 text-white' : 'bg-white text-ink'}`}>{tag}</span>}
      </div>
      <div className={`flex min-w-0 flex-1 flex-col ${list ? '' : 'pt-3'}`}>
        <p className="text-xs text-ink/65">{product.brand}</p>
        <h3 className="font-sans leading-snug font-medium"><Link to={`/product/${product.slug}`} className="link">{product.name}</Link></h3>
        <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-sm"><span className={offPct(product) > 0 ? 'font-semibold text-red-700' : 'font-semibold'}>{money(finalPrice(product))}</span>{offPct(product) > 0 && <s className="text-ink/65"><span className="sr-only">Was </span>{money(product.price)}</s>}</p>
        {reviews.length > 0 && <Stars value={average(reviews)} count={reviews.length} />}
        {product.stock > 0 && product.stock <= 5 && <p className="text-xs text-red-700">Only {product.stock} left</p>}
        {product.colors.length > 1 && (
          <div className="mt-1.5 -ml-1 flex">
            {product.colors.map((c) => <button key={c} onClick={() => setColor(c)} aria-label={`Show ${product.name} in ${c}`} aria-pressed={c === color} className="group/dot p-1"><span className="block size-5 rounded-full border border-ink/25 ring-ink ring-offset-2 group-aria-pressed/dot:ring-1" style={{ background: COLORS[c] }} /></button>)}
          </div>
        )}
        {list && <p className="mt-2 hidden text-sm text-ink/70 sm:block">{product.description}</p>}
        <div className="mt-auto flex flex-wrap gap-2 pt-3">
          <button className={`btn btn-light btn-sm min-h-9 ${list ? '' : 'flex-1'}`} disabled={!product.stock} onClick={() => setQuick(true)} aria-label={`Quick add ${product.name}`}><FiShoppingBag /> {product.stock ? 'Quick add' : 'Sold out'}</button>
          {list && <>
            <button className="btn btn-light btn-sm" onClick={toggleWish}><FiHeart className={wished ? 'fill-red-600 text-red-600' : ''} /> {wished ? 'Saved' : 'Save'}</button>
            <button className="btn btn-light btn-sm" onClick={toggleCompare}><FiColumns /> {compared ? 'Compared' : 'Compare'}</button>
          </>}
        </div>
      </div>
      {quick && <QuickView product={{ ...product, colors: [color, ...product.colors.filter((c) => c !== color)] }} onClose={close} />}
    </article>
  )
}

export const Grid = ({ products }) => (
  <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
    {products.map((p) => <ProductCard key={p.id} product={p} />)}
  </div>
)
