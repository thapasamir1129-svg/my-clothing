import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { FiCheck, FiFilter, FiGrid, FiList, FiX } from 'react-icons/fi'
import { useStore } from '../store/store.jsx'
import ProductCard, { sizeName, useCatalog } from '../components/ProductCard.jsx'
import { Dialog } from '../components/Dialog.jsx'
import { Empty, useTitle } from '../components/ui.jsx'
import { average, finalPrice, money, offPct } from '../lib/utils.js'
import { COLORS, SIZES } from '../data/seed.js'

const sorts = {
  popular: ['Most popular', (a, b) => b.views - a.views],
  newest: ['Newest', (a, b) => b.added.localeCompare(a.added)],
  best: ['Best selling', (a, b) => b.sold - a.sold],
  low: ['Price: low to high', (a, b) => finalPrice(a) - finalPrice(b)],
  high: ['Price: high to low', (a, b) => finalPrice(b) - finalPrice(a)],
}
// How each filter reads a product. A product passes if it has any of the ticked values.
const facets = { category: (p) => [p.category], sub: (p) => [p.sub], brand: (p) => [p.brand], size: (p) => p.sizes, color: (p) => p.colors }
const FILTERS = [...Object.keys(facets), 'min', 'max', 'rating', 'sale', 'stock']

const Group = ({ title, children }) => (
  <details open className="border-b border-ink/10 py-4 first:pt-0">
    <summary className="mb-1 font-medium">{title}</summary>
    <div className="pt-2">{children}</div>
  </details>
)

export default function Catalog() {
  const { name } = useParams()
  const [params, setParams] = useSearchParams()
  const { db } = useStore()
  const all = useCatalog()
  const [view, setView] = useState('grid')
  const [drawer, setDrawer] = useState(false)
  const get = (k) => params.get(k) || ''
  const list = (k) => get(k).split(',').filter(Boolean)
  const change = (edit) => { const next = new URLSearchParams(params); edit(next); setParams(next, { replace: true }) }
  const set = (key, value) => change((n) => (value ? n.set(key, value) : n.delete(key)))
  const toggle = (key, value) => { const now = list(key); set(key, (now.includes(value) ? now.filter((x) => x !== value) : [...now, value]).join(',')) }
  // Clearing filters keeps the search words and the Men, Women or Kids section.
  const clear = () => change((n) => FILTERS.forEach((k) => n.delete(k)))

  const gender = get('gender')
  const q = get('q').toLowerCase().trim()
  const title = name || (q ? `Results for “${get('q')}”` : { Men: 'Men', Women: 'Women', Kids: 'Kids' }[gender] || (get('sale') ? 'Sale' : get('sort') === 'newest' ? 'New in' : 'All products'))
  useTitle(title)

  const category = db.categories.find((c) => c.name === name)
  const rating = (p) => average(db.reviews.filter((r) => r.productId === p.id && !r.hidden))
  const shopName = (p) => db.sellers.find((s) => s.id === p.sellerId)?.shopName || ''
  const words = q.split(/\s+/).filter(Boolean)

  // Everything in this section, before the shopper's own filters.
  const base = all.filter((p) => {
    const text = `${p.name} ${p.brand} ${p.sub} ${p.category} ${p.gender} ${p.colors.join(' ')} ${shopName(p)}`.toLowerCase()
    return (!name || p.category === name) && words.every((w) => text.includes(w)) && (!gender || p.gender === gender || (p.gender === 'Unisex' && gender !== 'Kids'))
  })
  const passes = (p, skip) =>
    Object.entries(facets).every(([k, read]) => k === skip || !list(k).length || read(p).some((v) => list(k).includes(v))) &&
    (!get('min') || finalPrice(p) >= Number(get('min'))) &&
    (!get('max') || finalPrice(p) <= Number(get('max'))) &&
    (!get('rating') || rating(p) >= Number(get('rating'))) &&
    (!get('sale') || offPct(p) > 0) &&
    (!get('stock') || p.stock > 0)
  const shown = base.filter((p) => passes(p)).sort((a, b) => !a.stock - !b.stock || (sorts[get('sort')] || sorts.popular)[1](a, b))

  // Only offers choices that exist here, with how many products each one gives.
  const options = (k, order) => {
    const counts = {}
    base.filter((p) => passes(p, k)).forEach((p) => facets[k](p).forEach((v) => { counts[v] = (counts[v] || 0) + 1 }))
    const values = [...new Set([...base.flatMap(facets[k]), ...list(k)])]
    if (order) values.sort((a, b) => order.indexOf(a) - order.indexOf(b)); else values.sort()
    return values.map((v) => [v, counts[v] || 0])
  }

  const chips = [
    ...Object.keys(facets).flatMap((k) => list(k).map((v) => [`${k}-${v}`, k === 'size' ? `Size ${sizeName(v)}` : v, () => toggle(k, v)])),
    ...[['min', (v) => `From ${money(v)}`], ['max', (v) => `Up to ${money(v)}`], ['rating', (v) => `${v} stars and up`], ['sale', () => 'On sale'], ['stock', () => 'In stock']].filter(([k]) => get(k)).map(([k, label]) => [k, label(get(k)), () => set(k, '')]),
  ]

  const checks = (k) => (
    <ul className="space-y-0.5">{options(k).map(([v, n]) => (
      <li key={v}><label className={`flex cursor-pointer items-center gap-2.5 py-1 text-sm ${n ? '' : 'text-ink/60'}`}><input type="checkbox" className="size-4 accent-ink" checked={list(k).includes(v)} onChange={() => toggle(k, v)} /><span className="flex-1">{v}</span><span className="text-ink/60">{n}</span></label></li>
    ))}</ul>
  )
  const filters = (
    <>
      {!name && <Group title="Category">{checks('category')}</Group>}
      {!category && <Group title="Type">{checks('sub')}</Group>}
      <Group title="Size"><div className="flex flex-wrap gap-1.5">{options('size', SIZES).map(([v]) => <button key={v} className="chip !h-9" aria-pressed={list('size').includes(v)} onClick={() => toggle('size', v)}>{sizeName(v)}</button>)}</div></Group>
      <Group title="Colour">
        <div className="grid grid-cols-5 gap-y-2">{options('color', Object.keys(COLORS)).map(([v]) => (
          <button key={v} aria-pressed={list('color').includes(v)} onClick={() => toggle('color', v)} className="group/c text-xs">
            <span className="mx-auto mb-1 grid size-8 place-items-center rounded-full border border-ink/25 ring-ink ring-offset-2 group-aria-pressed/c:ring-2" style={{ background: COLORS[v] }}>{list('color').includes(v) && <FiCheck className={['White', 'Beige'].includes(v) ? '' : 'text-white'} />}</span>{v}
          </button>
        ))}</div>
      </Group>
      <Group title="Price (Rs.)">
        <div className="flex items-center gap-2 text-sm">{[['min', 'From'], ['max', 'To']].map(([k, label]) => <input key={k} className="input" type="number" min="0" step="100" placeholder={label} aria-label={`${label} price`} value={get(k)} onChange={(e) => set(k, e.target.value)} />)}</div>
      </Group>
      <Group title="Brand">{checks('brand')}</Group>
      <Group title="More">
        {[['sale', 'On sale', '1'], ['stock', 'In stock', '1'], ['rating', '4 stars and up', '4']].map(([k, label, v]) => (
          <label key={k} className="flex cursor-pointer items-center gap-2.5 py-1 text-sm"><input type="checkbox" className="size-4 accent-ink" checked={!!get(k)} onChange={(e) => set(k, e.target.checked ? v : '')} /> {label}</label>
        ))}
      </Group>
    </>
  )

  return (
    <>
      <h1 className="text-3xl sm:text-4xl">{title}</h1>
      {category && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {['', ...category.subs].map((s) => <button key={s} onClick={() => set('sub', s)} aria-pressed={get('sub') === s} className="chip whitespace-nowrap">{s || 'All'}</button>)}
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button className="btn btn-light lg:hidden" onClick={() => setDrawer(true)}><FiFilter /> Filters{chips.length > 0 && ` (${chips.length})`}</button>
        <p className="mr-auto text-sm text-ink/70 max-lg:order-last max-lg:w-full" role="status">{shown.length} {shown.length === 1 ? 'product' : 'products'}</p>
        <select className="input ml-auto !w-auto" value={get('sort') || 'popular'} onChange={(e) => set('sort', e.target.value)} aria-label="Sort by">
          {Object.entries(sorts).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <div className="hidden sm:flex">{[['grid', FiGrid], ['list', FiList]].map(([v, Icon]) => <button key={v} onClick={() => setView(v)} aria-label={`${v} view`} aria-pressed={view === v} className="rounded-full p-2.5 aria-pressed:bg-beige"><Icon /></button>)}</div>
      </div>
      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {chips.map(([key, label, remove]) => <button key={key} onClick={remove} aria-label={`Remove filter: ${label}`} className="inline-flex items-center gap-1.5 rounded-full bg-beige px-3 py-1.5 text-sm hover:bg-sand">{label} <FiX /></button>)}
          <button className="link px-2 text-sm" onClick={clear}>Clear all</button>
        </div>
      )}

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[15rem_1fr]">
        <aside aria-label="Filters" className="hidden lg:block">{filters}</aside>
        {!shown.length ? (
          <Empty title="No products match" text={chips.length ? 'Try removing a filter.' : 'Try another word, or look through all products.'}>
            <button className="btn btn-dark" onClick={() => (chips.length ? clear() : setParams({}))}>{chips.length ? 'Clear filters' : 'See all products'}</button>
          </Empty>
        ) : (
          <div className={view === 'grid' ? 'grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3' : 'space-y-3'}>
            {shown.map((p) => <ProductCard key={p.id} product={p} list={view === 'list'} />)}
          </div>
        )}
      </div>

      {drawer && (
        <Dialog label="Filters" onClose={() => setDrawer(false)} className="drawer mr-0 ml-auto flex h-dvh max-h-none w-full max-w-sm flex-col">
          <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4"><h2 className="text-2xl">Filters</h2><button onClick={() => setDrawer(false)} aria-label="Close filters" className="rounded-full p-2 hover:bg-mist"><FiX /></button></div>
          <div className="flex-1 overflow-y-auto p-5">{filters}</div>
          <div className="grid grid-cols-2 gap-2 border-t border-ink/10 p-4"><button className="btn btn-light" onClick={clear}>Clear all</button><button className="btn btn-dark" onClick={() => setDrawer(false)}>Show {shown.length}</button></div>
        </Dialog>
      )}
    </>
  )
}
