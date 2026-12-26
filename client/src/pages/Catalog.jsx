import { useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { FiCheck, FiFilter, FiGrid, FiList, FiX } from 'react-icons/fi'
import { useStore } from '../store/store.jsx'
import { toProduct } from '../features/catalog/catalogSlice.js'
import { useApi } from '../lib/useApi.js'
import ProductCard, { sizeName } from '../components/ProductCard.jsx'
import { Dialog } from '../components/Dialog.jsx'
import { Empty, useTitle } from '../components/ui.jsx'
import Waiting from '../components/Waiting.jsx'
import { money } from '../lib/utils.js'
import { COLORS, SIZES } from '../data/options.js'

const PER_PAGE = 12
const sorts = { popular: 'Most popular', newest: 'Newest', best: 'Best selling', low: 'Price: low to high', high: 'Price: high to low', deal: 'Biggest discount' }
const lists = ['category', 'sub', 'brand', 'size', 'color'] // filters where several values can be ticked
const FILTERS = [...lists, 'min', 'max', 'rating', 'sale', 'stock']
const paisa = (rupees) => (rupees !== '' && Number(rupees) >= 0 ? Math.round(Number(rupees) * 100) : undefined)

const Group = ({ title, children }) => (
  <details open className="border-b border-ink/10 py-4 first:pt-0">
    <summary className="mb-1 font-medium">{title}</summary>
    <div className="pt-2">{children}</div>
  </details>
)

function Pages({ page, total, to }) {
  if (total < 2) return null
  return (
    <nav aria-label="Pages" className="mt-10 flex flex-wrap items-center justify-center gap-2">
      {page > 1 && <Link className="btn btn-light" rel="prev" to={to(page - 1)}>Previous</Link>}
      {Array.from({ length: total }, (_, i) => i + 1).filter((n) => n === 1 || n === total || Math.abs(n - page) < 3).map((n) => (
        <Link key={n} to={to(n)} aria-label={`Page ${n}`} aria-current={n === page ? 'page' : undefined} className="grid size-10 place-items-center rounded-full text-sm hover:bg-mist aria-[current=page]:bg-ink aria-[current=page]:text-white">{n}</Link>
      ))}
      {page < total && <Link className="btn btn-light" rel="next" to={to(page + 1)}>Next</Link>}
    </nav>
  )
}

export default function Catalog() {
  const { name } = useParams()
  const { pathname } = useLocation()
  const [params, setParams] = useSearchParams()
  const { catalog } = useStore()
  const [view, setView] = useState('grid')
  const [drawer, setDrawer] = useState(false)
  const get = (k) => params.get(k) || ''
  const list = (k) => get(k).split(',').filter(Boolean)
  // Any change to the filters goes back to page 1.
  const change = (edit) => { const next = new URLSearchParams(params); edit(next); next.delete('page'); setParams(next, { replace: true }) }
  const set = (key, value) => change((n) => (value ? n.set(key, value) : n.delete(key)))
  const toggle = (key, value) => { const now = list(key); set(key, (now.includes(value) ? now.filter((x) => x !== value) : [...now, value]).join(',')) }
  // Clearing filters keeps the search words and the Men, Women or Kids section.
  const clear = () => change((n) => FILTERS.forEach((k) => n.delete(k)))

  const gender = ['Men', 'Women', 'Kids'].includes(get('gender')) ? get('gender') : undefined
  const sort = sorts[get('sort')] ? get('sort') : 'popular'
  const shop = catalog.sellers.find((s) => s.slug === get('shop'))
  const title = name || (get('q') ? `Results for “${get('q')}”` : shop?.shopName || gender || (get('sale') ? 'Sale' : get('sort') === 'newest' ? 'New in' : 'All products'))
  useTitle(title)
  const category = catalog.categories.find((c) => c.name === name)

  const query = {
    section: name, q: get('q').trim().slice(0, 100) || undefined, gender, shop: get('shop') || undefined,
    ...Object.fromEntries(lists.map((k) => [k, get(k) || undefined])),
    min: paisa(get('min')), max: paisa(get('max')), rating: get('rating') || undefined, sale: get('sale') ? '1' : undefined, inStock: get('stock') ? '1' : undefined,
  }
  const found = useApi('/products', { ...query, sort, page: Math.max(1, parseInt(get('page')) || 1), limit: PER_PAGE })
  const choices = useApi('/products/filters', query).data

  // Only offers choices that exist in this section, with how many products each one gives.
  const options = (k, order) => {
    const all = (choices?.[k] || []).map((o) => [o.value, o.count])
    return order ? all.sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)) : all
  }
  const chips = [
    ...lists.flatMap((k) => list(k).map((v) => [`${k}-${v}`, k === 'size' ? `Size ${sizeName(v)}` : v, () => toggle(k, v)])),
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
        {/* Applies when you leave the box or press Enter, not on every digit. */}
        <div className="flex items-center gap-2 text-sm">{[['min', 'From'], ['max', 'To']].map(([k, label]) => <input key={k + get(k)} className="input" type="number" min="0" step="100" placeholder={label} aria-label={`${label} price`} defaultValue={get(k)} onBlur={(e) => e.target.value !== get(k) && set(k, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} />)}</div>
      </Group>
      <Group title="Brand">{checks('brand')}</Group>
      <Group title="Customer rating"><div className="flex flex-wrap gap-1.5">{['4', '3'].map((n) => <button key={n} className="chip !h-9" aria-pressed={get('rating') === n} onClick={() => set('rating', get('rating') === n ? '' : n)}>{n} stars and up</button>)}</div></Group>
      <Group title="More">
        {[['sale', 'On sale'], ['stock', 'In stock']].map(([k, label]) => (
          <label key={k} className="flex cursor-pointer items-center gap-2.5 py-1 text-sm"><input type="checkbox" className="size-4 accent-ink" checked={!!get(k)} onChange={(e) => set(k, e.target.checked ? '1' : '')} /> {label}</label>
        ))}
      </Group>
    </>
  )
  const pageLink = (n) => { const next = new URLSearchParams(params); if (n > 1) next.set('page', n); else next.delete('page'); return `${pathname}?${next}` }

  return (
    <>
      <h1 className="text-3xl sm:text-4xl">{title}</h1>
      {shop && title === shop.shopName && <p className="mt-2 max-w-xl text-ink/70">{shop.description} {shop.address}.</p>}
      {category && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {['', ...category.subs].map((s) => <button key={s} onClick={() => set('sub', s)} aria-pressed={get('sub') === s} className="chip whitespace-nowrap">{s || 'All'}</button>)}
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button className="btn btn-light lg:hidden" onClick={() => setDrawer(true)}><FiFilter /> Filters{chips.length > 0 && ` (${chips.length})`}</button>
        <p className="mr-auto text-sm text-ink/70 max-lg:order-last max-lg:w-full" role="status">{found.loading ? 'Loading…' : found.data && `${found.total} ${found.total === 1 ? 'product' : 'products'}`}</p>
        <select className="input ml-auto !w-auto" value={sort} onChange={(e) => set('sort', e.target.value)} aria-label="Sort by">
          {Object.entries(sorts).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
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
        {!found.data ? <Waiting on={found} title="Products could not be loaded" /> : !found.data.length ? (
          <Empty title="No products match" text={chips.length ? 'Try removing a filter.' : 'Try another word, or look through all products.'}>
            <button className="btn btn-dark" onClick={() => (chips.length ? clear() : setParams({}))}>{chips.length ? 'Clear filters' : 'See all products'}</button>
          </Empty>
        ) : (
          <div className={found.loading ? 'opacity-60' : ''}>
            <div className={view === 'grid' ? 'grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3' : 'space-y-3'}>
              {found.data.map(toProduct).map((p) => <ProductCard key={p.id} product={p} list={view === 'list'} />)}
            </div>
            <Pages page={found.page} total={found.totalPages} to={pageLink} />
          </div>
        )}
      </div>

      {drawer && (
        <Dialog label="Filters" onClose={() => setDrawer(false)} className="drawer mr-0 ml-auto flex h-dvh max-h-none w-full max-w-sm flex-col">
          <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4"><h2 className="text-2xl">Filters</h2><button onClick={() => setDrawer(false)} aria-label="Close filters" className="rounded-full p-2 hover:bg-mist"><FiX /></button></div>
          <div className="flex-1 overflow-y-auto p-5">{filters}</div>
          <div className="grid grid-cols-2 gap-2 border-t border-ink/10 p-4"><button className="btn btn-light" onClick={clear}>Clear all</button><button className="btn btn-dark" onClick={() => setDrawer(false)}>Show {found.total ?? ''}</button></div>
        </Dialog>
      )}
    </>
  )
}
