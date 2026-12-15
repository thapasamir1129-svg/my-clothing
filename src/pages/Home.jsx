import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/store.jsx'
import { Grid, useCatalog } from '../components/ProductCard.jsx'
import ProductImage from '../components/ProductImage.jsx'
import { BRANDS } from '../data/seed.js'
import { offPct } from '../lib/utils.js'

function Countdown() {
  const left = () => Math.max(0, new Date().setHours(23, 59, 59, 999) - Date.now())
  const [ms, setMs] = useState(left)
  useEffect(() => { const t = setInterval(() => setMs(left()), 1000); return () => clearInterval(t) }, [])
  return <span className="tabular-nums">{new Date(ms).toISOString().slice(11, 19)}</span>
}

const Section = ({ title, to = '/shop', children }) => (
  <section className="mt-14">
    <div className="mb-5 flex items-end justify-between gap-4">
      <h2 className="text-2xl sm:text-3xl">{title}</h2>
      <Link to={to} className="text-sm underline underline-offset-4">View all</Link>
    </div>
    {children}
  </section>
)

export default function Home() {
  const { db, user } = useStore()
  const products = useCatalog()
  const banners = db.banners.filter((b) => b.active)
  const [slide, setSlide] = useState(0)
  const banner = banners[slide % (banners.length || 1)]
  const top = (compare) => [...products].sort(compare).slice(0, 4)
  const liked = new Set(products.filter((p) => db.recent.includes(p.id) || user?.wishlist.includes(p.id)).map((p) => p.category))
  const recommended = products.filter((p) => liked.has(p.category) && !db.recent.includes(p.id)).slice(0, 4)
  const recent = db.recent.map((id) => products.find((p) => p.id === id)).filter(Boolean).slice(0, 4)

  return (
    <>
      <section className="grid items-center gap-8 overflow-hidden rounded-3xl bg-beige p-6 sm:p-12 md:grid-cols-2">
        <div>
          <h1 className="text-4xl leading-tight sm:text-6xl">{banner?.title || 'MY CLOTHING'}</h1>
          <p className="mt-4 max-w-md text-ink/70">{banner?.text}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link className="btn btn-dark" to={banner?.link || '/shop'}>Shop the collection</Link>
            <Link className="btn btn-light" to="/shop?sale=1">See offers</Link>
          </div>
          {banners.length > 1 && <div className="mt-6 flex gap-2">{banners.map((b, i) => <button key={b.id} aria-label={`Banner ${i + 1}`} onClick={() => setSlide(i)} className={`h-2 rounded-full ${b === banner ? 'w-8 bg-ink' : 'w-2 bg-ink/30'}`} />)}</div>}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {['p-23', 'p-6', 'p-4'].map((id, i) => products.find((p) => p.id === id) || products[i]).filter(Boolean).map((p, i) => (
            <Link key={p.id} to={`/product/${p.id}`} className={`rounded-full bg-white px-2 py-10 transition hover:-translate-y-1 ${i === 1 ? '-mt-4 py-16' : 'mt-4'}`}><ProductImage product={p} /></Link>
          ))}
        </div>
      </section>

      <Section title="Shop by categories">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {db.categories.map((c) => {
            const sample = products.find((p) => p.category === c.name)
            return (
              <Link key={c.id} to={`/category/${encodeURIComponent(c.name)}`} className="group rounded-2xl bg-mist p-4 text-center">
                <div className="mx-auto w-24">{sample && <ProductImage product={sample} className="transition group-hover:scale-110" />}</div>
                <p className="mt-2 text-sm font-medium">{c.name}</p>
              </Link>
            )
          })}
        </div>
      </Section>

      {products.some((p) => p.flash && offPct(p)) && (
        <Section title={<>Flash sale ends in <Countdown /></>} to="/shop?sale=1"><Grid products={products.filter((p) => p.flash && offPct(p)).slice(0, 4)} /></Section>
      )}
      <Section title="New arrivals" to="/shop?sort=newest"><Grid products={top((a, b) => b.added.localeCompare(a.added))} /></Section>
      <Section title="Trending products" to="/shop?sort=popular"><Grid products={top((a, b) => b.views - a.views)} /></Section>
      <Section title="Best sellers" to="/shop?sort=best"><Grid products={top((a, b) => b.sold - a.sold)} /></Section>

      <Section title="Featured brands">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {BRANDS.map((b) => <Link key={b} to={`/shop?brand=${encodeURIComponent(b)}`} className="rounded-2xl border border-ink/10 py-6 text-center font-display hover:bg-beige">{b}</Link>)}
        </div>
      </Section>

      <Section title="Special discounts" to="/shop?sale=1"><Grid products={top((a, b) => offPct(b) - offPct(a))} /></Section>
      <Section title="Recommended for you"><Grid products={recommended.length ? recommended : products.slice(8, 12)} /></Section>
      {recent.length > 0 && <Section title="Recently viewed"><Grid products={recent} /></Section>}
    </>
  )
}
