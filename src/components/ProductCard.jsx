import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FiColumns, FiEye, FiHeart, FiShoppingBag } from 'react-icons/fi'
import { useStore } from '../store/store.jsx'
import * as act from '../store/actions.js'
import { average, finalPrice, money, offPct } from '../lib/utils.js'
import { COLORS } from '../data/seed.js'
import ProductImage from './ProductImage.jsx'
import { Badge, Modal, Stars } from './ui.jsx'

export const Price = ({ product, big }) => (
  <p className={`flex flex-wrap items-baseline gap-x-2 ${big ? 'text-2xl' : 'text-sm'}`}>
    <span className="font-semibold">{money(finalPrice(product))}</span>
    {offPct(product) > 0 && <>
      <s className="text-ink/45">{money(product.price)}</s>
      <span className="text-red-700">{offPct(product)}% off</span>
    </>}
  </p>
)

export function Options({ product, size, setSize, color, setColor }) {
  return (
    <>
      <p className="mt-4 mb-2 text-sm font-medium">Colour: {color}</p>
      <div className="flex flex-wrap gap-2">
        {product.colors.map((c) => (
          <button key={c} onClick={() => setColor(c)} aria-label={c} aria-pressed={c === color} className="rounded-full border-2 border-transparent p-0.5 aria-pressed:border-ink">
            <span className="block size-7 rounded-full border border-ink/15" style={{ background: COLORS[c] }} />
          </button>
        ))}
      </div>
      <p className="mt-4 mb-2 text-sm font-medium">Size</p>
      <div className="flex flex-wrap gap-2">
        {product.sizes.map((s) => (
          <button key={s} onClick={() => setSize(s)} aria-pressed={s === size} className="h-10 min-w-10 rounded-full border border-ink/25 px-3 text-sm aria-pressed:bg-ink aria-pressed:text-white">{s}</button>
        ))}
      </div>
    </>
  )
}

export function useWish(product) {
  const { user, run } = useStore()
  const wished = !!user?.wishlist.includes(product.id)
  const toggle = () => run((d) => act.toggleWish(d, product.id), wished ? 'Removed from wishlist.' : 'Saved to wishlist.')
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
  const { run } = useStore()
  const [size, setSize] = useState(product.sizes[0])
  const [color, setColor] = useState(product.colors[0])
  return (
    <Modal title={product.name} onClose={onClose} wide>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-2xl bg-mist p-6"><ProductImage product={product} color={color} /></div>
        <div>
          <Price product={product} big />
          <p className="mt-2 text-sm text-ink/70">{product.description}</p>
          <Options product={product} size={size} setSize={setSize} color={color} setColor={setColor} />
          <div className="mt-6 flex flex-wrap gap-2">
            <button className="btn btn-dark" disabled={!product.stock} onClick={() => run((d) => act.addToCart(d, product.id, size, color), 'Added to cart.') && onClose()}>Add to cart</button>
            <Link className="btn btn-light" to={`/product/${product.id}`} onClick={onClose}>Full details</Link>
          </div>
        </div>
      </div>
    </Modal>
  )
}

export default function ProductCard({ product, list }) {
  const { db, run } = useStore()
  const [quick, setQuick] = useState(false)
  const [wished, toggleWish] = useWish(product)
  const [compared, toggleCompare] = useCompare(product)
  const reviews = db.reviews.filter((r) => r.productId === product.id && !r.hidden)
  const icon = 'grid size-9 place-items-center rounded-full bg-white shadow-sm hover:bg-beige'
  return (
    <article className={`group ${list ? 'flex gap-4 rounded-2xl border border-ink/10 p-3' : ''}`}>
      <div className={`relative overflow-hidden rounded-2xl bg-mist ${list ? 'w-28 shrink-0 self-start sm:w-44' : ''}`}>
        <Link to={`/product/${product.id}`} className="block p-4">
          <ProductImage product={product} className="transition duration-500 group-hover:scale-110" />
        </Link>
        {!list && (
          <div className="absolute top-2 right-2 flex flex-col gap-1.5">
            <button className={icon} onClick={toggleWish} aria-label="Wishlist" aria-pressed={wished}><FiHeart className={wished ? 'fill-red-600 text-red-600' : ''} /></button>
            <button className={icon} onClick={() => setQuick(true)} aria-label="Quick view"><FiEye /></button>
            <button className={`${icon} ${compared ? '!bg-sand' : ''}`} onClick={toggleCompare} aria-label="Compare" aria-pressed={compared}><FiColumns /></button>
          </div>
        )}
        {!product.stock && <span className="absolute bottom-2 left-2"><Badge>Out of Stock</Badge></span>}
      </div>
      <div className={list ? 'min-w-0 flex-1' : 'pt-3'}>
        <p className="text-xs text-ink/50">{product.brand}</p>
        <h3 className="truncate font-sans font-medium"><Link to={`/product/${product.id}`} className="hover:underline">{product.name}</Link></h3>
        <Price product={product} />
        <div className="mt-1 flex flex-wrap justify-between gap-1 text-xs text-ink/60">
          <Stars value={average(reviews)} count={reviews.length} />
          <span>{product.stock ? `${product.stock} in stock` : 'Out of stock'}</span>
        </div>
        {list && <p className="mt-2 hidden text-sm text-ink/70 sm:block">{product.description}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn btn-light btn-sm flex-1" disabled={!product.stock}
            onClick={() => run((d) => act.addToCart(d, product.id, product.sizes[0], product.colors[0]), `Added ${product.colors[0]}, size ${product.sizes[0]}.`)}>
            <FiShoppingBag /> Add to cart
          </button>
          {list && <>
            <button className="btn btn-light btn-sm" onClick={toggleWish}><FiHeart className={wished ? 'fill-red-600' : ''} /> Wishlist</button>
            <button className="btn btn-light btn-sm" onClick={() => setQuick(true)}><FiEye /> Quick view</button>
            <button className="btn btn-light btn-sm" onClick={toggleCompare}><FiColumns /> {compared ? 'Compared' : 'Compare'}</button>
          </>}
        </div>
      </div>
      {quick && <QuickView product={product} onClose={() => setQuick(false)} />}
    </article>
  )
}

export const Grid = ({ products }) => (
  <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
    {products.map((p) => <ProductCard key={p.id} product={p} />)}
  </div>
)

// Products that shoppers can see: active, from approved sellers.
export function useCatalog() {
  const { db } = useStore()
  const active = new Set(db.users.filter((u) => u.active).map((u) => u.id))
  const approved = new Set(db.sellers.filter((s) => s.status === 'Approved' && active.has(s.userId)).map((s) => s.id))
  return db.products.filter((p) => p.active && approved.has(p.sellerId))
}
