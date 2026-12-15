import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { FiFilter, FiGrid, FiList } from 'react-icons/fi'
import { useStore } from '../store/store.jsx'
import ProductCard, { useCatalog } from '../components/ProductCard.jsx'
import { Empty } from '../components/ui.jsx'
import { average, finalPrice, offPct } from '../lib/utils.js'
import { COLORS, SIZES } from '../data/seed.js'

const sorts = {
  popular: ['Popularity', (a, b) => b.views - a.views],
  newest: ['Newest', (a, b) => b.added.localeCompare(a.added)],
  best: ['Best selling', (a, b) => b.sold - a.sold],
  low: ['Price: low to high', (a, b) => finalPrice(a) - finalPrice(b)],
  high: ['Price: high to low', (a, b) => finalPrice(b) - finalPrice(a)],
}

const Select = ({ label, k, options, get, set }) => (
  <label className="block text-sm font-medium">{label}
    <select className="input mt-1" value={get(k)} onChange={(e) => set(k, e.target.value)}>
      <option value="">All</option>
      {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}
    </select>
  </label>
)

export default function Catalog() {
  const { name } = useParams()
  const [params, setParams] = useSearchParams()
  const { db } = useStore()
  const all = useCatalog()
  const [view, setView] = useState('grid')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(true)
  const get = (k) => params.get(k) || ''
  const set = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    setParams(next, { replace: true })
  }

  useEffect(() => {
    setLoading(true)
    const t = setTimeout(() => setLoading(false), 250)
    return () => clearTimeout(t)
  }, [name, params.get('gender')])

  const category = db.categories.find((c) => c.name === (name || get('category')))
  const subs = category ? category.subs : [...new Set(db.categories.flatMap((c) => c.subs))]
  const q = get('q').toLowerCase()
  const rating = (p) => average(db.reviews.filter((r) => r.productId === p.id && !r.hidden))
  const shopName = (p) => db.sellers.find((s) => s.id === p.sellerId)?.shopName || ''

  const list = all
    .filter((p) =>
      (!(name || get('category')) || p.category === (name || get('category'))) &&
      (!q || `${p.name} ${p.brand} ${p.sub} ${p.category} ${shopName(p)}`.toLowerCase().includes(q)) &&
      (!get('gender') || p.gender === get('gender') || (p.gender === 'Unisex' && get('gender') !== 'Kids')) &&
      (!get('sub') || p.sub === get('sub')) &&
      (!get('brand') || p.brand === get('brand')) &&
      (!get('size') || p.sizes.includes(get('size'))) &&
      (!get('color') || p.colors.includes(get('color'))) &&
      (!get('min') || finalPrice(p) >= Number(get('min'))) &&
      (!get('max') || finalPrice(p) <= Number(get('max'))) &&
      (!get('rating') || rating(p) >= Number(get('rating'))) &&
      (!get('sale') || offPct(p) > 0) &&
      (!get('stock') || p.stock > 0))
    .sort((sorts[get('sort')] || sorts.popular)[1])

  return (
    <>
      <h1 className="text-3xl sm:text-4xl">{name || (get('gender') ? `${get('gender')}'s collection` : get('q') ? `Results for “${get('q')}”` : 'Shop all')}</h1>
      {category && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {['', ...category.subs].map((s) => <button key={s} onClick={() => set('sub', s)} aria-pressed={get('sub') === s} className="btn btn-light btn-sm whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-white">{s || 'All'}</button>)}
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button className="btn btn-light btn-sm lg:hidden" onClick={() => setShow(!show)}><FiFilter /> Filters</button>
        <p className="mr-auto text-sm text-ink/60">{list.length} products</p>
        <select className="input !w-auto" value={get('sort') || 'popular'} onChange={(e) => set('sort', e.target.value)} aria-label="Sort by">
          {Object.entries(sorts).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
        </select>
        {[['grid', FiGrid], ['list', FiList]].map(([v, Icon]) => <button key={v} onClick={() => setView(v)} aria-label={`${v} view`} aria-pressed={view === v} className="rounded-full p-2 aria-pressed:bg-beige"><Icon /></button>)}
      </div>

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[15rem_1fr]">
        <aside className={`${show ? 'block' : 'hidden'} card space-y-3 lg:block`}>
          {!name && <Select get={get} set={set} label="Category" k="category" options={db.categories.map((c) => c.name)} />}
          <Select get={get} set={set} label="Type" k="sub" options={subs} />
          <Select get={get} set={set} label="Brand" k="brand" options={[...new Set(all.map((p) => p.brand))]} />
          <Select get={get} set={set} label="Size" k="size" options={SIZES} />
          <Select get={get} set={set} label="Colour" k="color" options={Object.keys(COLORS)} />
          <Select get={get} set={set} label="Rating" k="rating" options={[['4', '4 stars and up'], ['3', '3 stars and up']]} />
          <fieldset className="text-sm font-medium">Price range (Rs.)
            <div className="mt-1 flex gap-2">
              {['min', 'max'].map((k) => <input key={k} className="input" type="number" min="0" placeholder={k} aria-label={`${k} price`} value={get(k)} onChange={(e) => set(k, e.target.value)} />)}
            </div>
          </fieldset>
          {[['sale', 'On discount'], ['stock', 'In stock only']].map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!get(k)} onChange={(e) => set(k, e.target.checked ? '1' : '')} /> {label}</label>
          ))}
          <button className="btn btn-light btn-sm w-full" onClick={() => setParams({})}>Clear filters</button>
        </aside>

        {loading ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3" aria-label="Loading products">{[...Array(6)].map((_, i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-mist" />)}</div>
        ) : !list.length ? (
          <Empty title="No products match" text="Try removing a filter or searching for something else." />
        ) : (
          <div className={view === 'grid' ? 'grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3' : 'space-y-3'}>
            {list.map((p) => <ProductCard key={p.id} product={p} list={view === 'list'} />)}
          </div>
        )}
      </div>
    </>
  )
}
