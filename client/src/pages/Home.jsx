import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FiArrowRight, FiCreditCard, FiRefreshCw, FiShoppingBag, FiTruck } from 'react-icons/fi'
import { useStore } from '../store/store.jsx'
import { toProduct } from '../features/catalog/catalogSlice.js'
import { recent, useBrowserList } from '../lib/browserList.js'
import { useApi } from '../lib/useApi.js'
import Waiting from '../components/Waiting.jsx'
import { Grid } from '../components/ProductCard.jsx'
import ProductImage from '../components/ProductImage.jsx'
import { useTitle } from '../components/ui.jsx'
import { money } from '../lib/utils.js'

const Section = ({ title, to, children }) => (
  <section className="mt-16">
    <div className="mb-5 flex items-end justify-between gap-4">
      <h2 className="text-2xl sm:text-3xl">{title}</h2>
      {to && <Link to={to} aria-label={`View all: ${title}`} className="link inline-flex items-center gap-1 text-sm whitespace-nowrap">View all <FiArrowRight /></Link>}
    </div>
    {children}
  </section>
)

// Products by ID, in the order given.
function useProducts(ids) {
  const { data = [] } = useApi(ids.length ? '/products' : null, { ids: ids.join(), limit: 100 })
  return ids.map((id) => data.find((p) => p.id === id)).filter(Boolean).map(toProduct)
}

export default function Home() {
  useTitle('')
  const { catalog, user } = useStore()
  const looked = useBrowserList(recent)
  const home = useApi('/home')
  const brands = useApi('/products/filters').data?.brand || []
  const seen = useProducts(looked)
  const saved = useProducts(user?.wishlist?.slice(0, 8) || [])
  // Suggestions come from the categories you looked at or saved from.
  const liked = [...new Set([...seen, ...saved].map((p) => p.category))]
  const suggested = useApi(liked.length ? '/products' : null, { category: liked.join(), inStock: 1, limit: 24 }).data || []
  const { settings } = catalog
  const banners = catalog.banners.filter((b) => b.active)
  const [slide, setSlide] = useState(0)
  const banner = banners[slide % (banners.length || 1)]

  // Every section shows different products, so the page never repeats itself.
  const used = new Set()
  const pick = (list) => { const four = list.filter((p) => p.stock > 0 && !used.has(p.id)).slice(0, 4); four.forEach((p) => used.add(p.id)); return four }
  const list = (name) => (home.data?.[name] || []).map(toProduct)
  const samples = list('samples')
  const fresh = pick(list('newest'))
  const best = pick(list('best'))
  const sale = pick(list('deals'))
  const recommended = pick(suggested.map(toProduct).filter((p) => !looked.includes(p.id)))
  const hero = [['Hoodies', 1], ['Jackets', 0], ['Scarves', 0]].map(([sub, c]) => { const p = samples.find((x) => x.sub === sub && x.gender !== 'Kids'); return p && [p, p.colors[c] || p.colors[0]] }).filter(Boolean)
  const promises = [
    [FiTruck, settings.freeFrom > 0 ? `Free delivery over ${money(settings.freeFrom)}` : 'Delivery across Nepal', `From ${money(settings.feeValley)} in Kathmandu Valley`],
    [FiCreditCard, 'Cash on delivery', 'Pay when your parcel arrives'],
    [FiRefreshCw, '7-day returns', 'On unused items with tags'],
    [FiShoppingBag, 'Independent sellers', 'Every shop is checked before it can sell'],
  ]

  if (!home.data) return <Waiting on={home} title="The shop could not be loaded" />
  return (
    <>
      <section className="grid items-center gap-8 overflow-hidden rounded-3xl bg-beige p-6 sm:p-12 md:grid-cols-2">
        <div>
          <h1 className="text-4xl leading-tight sm:text-6xl">{banner?.title || 'MY CLOTHING'}</h1>
          <p className="mt-4 max-w-md text-lg text-ink/75">{banner?.text || 'Clothes, shoes and bags from independent sellers across Nepal.'}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link className="btn btn-dark" to={banner?.link || '/shop'}>Shop the collection</Link>
            <Link className="btn btn-light" to="/shop?gender=Women">Women</Link>
            <Link className="btn btn-light" to="/shop?gender=Men">Men</Link>
          </div>
          {banners.length > 1 && <div className="mt-4 -ml-2 flex">{banners.map((b, i) => <button key={b.id} aria-label={`Show banner ${i + 1}: ${b.title}`} aria-pressed={b === banner} onClick={() => setSlide(i)} className="p-2"><span className={`block h-2 rounded-full ${b === banner ? 'w-8 bg-ink' : 'w-2 bg-ink/30'}`} /></button>)}</div>}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {hero.map(([p, color], i) => (
            <Link key={p.id} to={`/product/${p.slug}`} aria-label={p.name} className={`rounded-full bg-white px-2 py-10 transition hover:-translate-y-1 ${i === 1 ? '-mt-4 py-16' : 'mt-4'}`}><ProductImage product={p} color={color} /></Link>
          ))}
        </div>
      </section>

      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 rounded-2xl border border-ink/10 p-5 lg:grid-cols-4">
        {promises.map(([Icon, title, text]) => <li key={title} className="flex gap-3 text-sm"><Icon className="mt-0.5 size-5 shrink-0" /><div><p className="font-medium">{title}</p><p className="text-ink/70">{text}</p></div></li>)}
      </ul>

      <Section title="Shop by category" to="/shop">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {catalog.categories.map((c) => {
            const sample = samples.find((p) => p.category === c.name && !used.has(`sub-${p.sub}`)) || samples.find((p) => p.category === c.name)
            if (!sample) return null
            used.add(`sub-${sample.sub}`)
            return (
              <Link key={c.id} to={`/category/${encodeURIComponent(c.name)}`} className="group rounded-2xl bg-mist p-5 text-center transition hover:bg-beige">
                <div className="mx-auto w-28"><ProductImage product={sample} color={sample.colors[1] || sample.colors[0]} className="transition group-hover:scale-105" /></div>
                <p className="mt-2 font-medium">{c.name}</p>
              </Link>
            )
          })}
        </div>
      </Section>

      <Section title="New in" to="/shop?sort=newest"><Grid products={fresh} /></Section>
      <Section title="Best sellers" to="/shop?sort=best"><Grid products={best} /></Section>
      {sale.length > 0 && <Section title="On sale" to="/shop?sale=1"><Grid products={sale} /></Section>}

      <Section title="Shop by brand">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {brands.slice(0, 12).map(({ value: b }) => <Link key={b} to={`/shop?brand=${encodeURIComponent(b)}`} className="rounded-2xl border border-ink/10 px-2 py-6 text-center font-display transition hover:bg-beige">{b}</Link>)}
        </div>
      </Section>

      <Section title="Our sellers">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {catalog.sellers.filter((s) => !s.status || s.status === 'Approved').slice(0, 6).map((s) => <Link key={s.id} to={`/shop?shop=${s.slug}`} className="rounded-2xl bg-mist p-5 transition hover:bg-beige"><p className="font-display text-lg">{s.shopName}</p><p className="text-sm text-ink/70">{s.address}</p><p className="mt-2 line-clamp-2 text-sm">{s.description}</p></Link>)}
        </div>
      </Section>

      {recommended.length > 0 && <Section title="You may also like"><Grid products={recommended} /></Section>}
      {seen.length > 0 && <Section title="Recently viewed"><Grid products={seen.slice(0, 4)} /></Section>}
    </>
  )
}
