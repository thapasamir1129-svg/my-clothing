import { Suspense, useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { FiBell, FiHeart, FiMenu, FiSearch, FiShoppingBag, FiUser, FiX } from 'react-icons/fi'
import { useDispatch } from 'react-redux'
import { api } from '../api/client.js'
import { startOver } from '../api/waking.js'
import { loadUser } from '../features/auth/authSlice.js'
import { catalogStale, loadCatalog } from '../features/catalog/catalogSlice.js'
import { Empty } from '../components/ui.jsx'
import { useStore } from '../store/store.jsx'
import { finalPrice, money, rules, today } from '../lib/utils.js'
import { METHODS } from '../features/orders/orders.js'
import { useUnread } from '../features/orders/useUnread.js'
import { compare, useBrowserList } from '../lib/browserList.js'
import Bag from '../components/Bag.jsx'
import PageError from '../components/PageError.jsx'
import { Loading } from '../components/Waiting.jsx'
import { toProduct } from '../features/catalog/catalogSlice.js'
import { useApi, useSettled } from '../lib/useApi.js'
import ProductImage from '../components/ProductImage.jsx'
import { dashboardPath } from '../features/auth/landing.js'
import { DEMO } from '../lib/live.js'

const nav = [['New in', '/shop?sort=newest'], ['Women', '/shop?gender=Women'], ['Men', '/shop?gender=Men'], ['Kids', '/shop?gender=Kids'], ['Shoes', '/category/Shoes'], ['Bags', '/category/Bags'], ['Accessories', '/category/Accessories'], ['Sale', '/shop?sale=1']]
const help = [['Track an order', '/track'], ['Delivery and returns', '/delivery'], ['Size guide', '/size-guide'], ['FAQ', '/faq'], ['Contact us', '/contact']]
const company = [['About us', '/about'], ['Become a seller', '/register?type=seller'], ['Privacy policy', '/privacy'], ['Terms and conditions', '/terms']]

function Search({ onDone }) {
  const [params] = useSearchParams()
  const current = params.get('q') || ''
  const [q, setQ] = useState(current)
  const [open, setOpen] = useState(false)
  const go = useNavigate()
  useEffect(() => setQ(current), [current])
  const text = q.trim().toLowerCase()
  const term = useSettled(text)
  const results = useApi(open && term.length > 1 ? '/products' : null, { q: term.slice(0, 100), limit: 5 })
  const found = (results.data || []).map(toProduct)
  const waiting = results.loading || term !== text
  const leave = (to) => { setOpen(false); document.activeElement?.blur(); go(to); onDone?.() }
  return (
    <form role="search" className="relative w-full" onSubmit={(e) => { e.preventDefault(); leave(text ? `/shop?q=${encodeURIComponent(q.trim())}` : '/shop') }}
      onFocus={() => setOpen(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      {open && text.length > 1 && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-ink/10 bg-white text-sm shadow-xl">
          {found.map((p) => (
            <button type="button" key={p.id} onClick={() => leave(`/product/${p.slug}`)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-mist focus-visible:bg-mist">
              <span className="w-10 shrink-0 rounded-lg bg-mist p-1"><ProductImage product={p} /></span><span className="flex-1">{p.name}</span><span>{money(finalPrice(p))}</span>
            </button>
          ))}
          {found.length ? <button className="w-full border-t border-ink/10 px-3 py-3 text-left font-medium hover:bg-mist">See all results</button> : <p className="p-3" role="status">{waiting ? 'Searching…' : results.error ? results.error.message : <>Nothing matches “{q.trim()}”. Try a shorter word.</>}</p>}
        </div>
      )}
      <FiSearch className="pointer-events-none absolute top-3 left-3 text-ink/60" />
      <input className="input !pl-9" type="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clothes, brands, shops" aria-label="Search products" />
    </form>
  )
}

export default function ShopLayout() {
  const { catalog, bag, user, attempt, toast, bagOpen, setBagOpen, catalogStatus } = useStore()
  const dispatch = useDispatch()
  const here = useLocation()
  const isHere = (to) => (to.includes('?') ? here.pathname + here.search === to : decodeURIComponent(here.pathname) === to)
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const { count } = bag
  const comparing = useBrowserList(compare).length
  const unread = useUnread()
  const icon = 'relative grid min-h-10 min-w-10 place-items-center rounded-full p-2 hover:bg-mist'
  const badge = (n) => n > 0 && <span className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-ink px-1 text-[10px] text-white">{n}</span>

  // Asks who is signed in as well, because that may have failed too.
  const retry = async () => {
    startOver()
    dispatch(catalogStale())
    await dispatch(loadUser())
    dispatch(loadCatalog())
  }
  const subscribe = async (e) => {
    e.preventDefault()
    const problem = rules.email(email)
    if (problem) return toast(problem, true)
    if (await attempt(() => api.post('/newsletter', { email }), 'You are subscribed.')) setEmail('')
  }

  return (
    <div className="flex min-h-screen flex-col">
      <button className="btn btn-dark fixed top-2 left-2 z-50 -translate-y-20 focus:translate-y-0" onClick={() => document.getElementById('main').focus()}>Skip to content</button>
      {catalog.settings.announcement && <p className="bg-ink px-4 py-1.5 text-center text-xs text-white">{catalog.settings.announcement}</p>}
      <header className="z-30 lg:sticky lg:top-0 border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3">
          <button className={`${icon} lg:hidden`} onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>{open ? <FiX /> : <FiMenu />}</button>
          <Link to="/" className="mr-auto whitespace-nowrap font-display text-lg tracking-wide sm:text-2xl">MY CLOTHING</Link>
          <div className="hidden w-80 md:block"><Search /></div>
          <Link to="/register?type=seller" className="link mx-2 hidden text-sm whitespace-nowrap sm:inline">Sell with us</Link>
          {user?.role === 'customer' && <Link to="/account/notifications" className={icon} aria-label="Notifications"><FiBell />{badge(unread)}</Link>}
          <Link to={dashboardPath(user)} className={`${icon} !flex items-center justify-center gap-1 text-sm`} aria-label={user ? 'My account' : 'Login or register'}>
            <FiUser /><span className="hidden xl:inline">{user ? user.name.split(' ')[0] : 'Login / Register'}</span>
          </Link>
          <Link to="/wishlist" className={icon} aria-label="Wishlist"><FiHeart />{badge(user?.wishlist.length)}</Link>
          <button onClick={() => setBagOpen(true)} className={icon} aria-label={`Open bag, ${count} items`}><FiShoppingBag />{badge(count)}</button>
        </div>
        <nav aria-label="Main" className={`${open ? 'flex' : 'hidden'} mx-auto max-w-7xl flex-col gap-1 px-4 pb-3 lg:flex lg:flex-row lg:gap-8`}>
          <div className="mb-2 md:hidden"><Search onDone={() => setOpen(false)} /></div>
          {nav.map(([label, to]) => <Link key={label} to={to} onClick={() => setOpen(false)} aria-current={isHere(to) ? 'page' : undefined} className={`border-b-2 border-transparent py-2 transition hover:text-amber-800 lg:py-1 lg:text-[15px] lg:aria-[current=page]:border-ink ${label === 'Sale' ? 'text-red-700' : ''}`}>{label}</Link>)}
          <Link to="/register?type=seller" onClick={() => setOpen(false)} className="py-2 sm:hidden">Sell with us</Link>
        </nav>
      </header>

      <main id="main" tabIndex={-1} className="outline-none mx-auto w-full max-w-7xl flex-1 px-4 py-6">{catalogStatus === 'ready' ? <PageError path={here.pathname}><Suspense fallback={<p className="p-10 text-center">Loading…</p>}><Outlet /></Suspense></PageError> : catalogStatus === 'loading' ? <Loading />
        : <Empty title="The shop could not be loaded" text="The server did not answer. Check your connection and try again."><button className="btn btn-dark" onClick={retry}>Try again</button></Empty>}</main>

      {bagOpen && <Bag />}
      {comparing > 0 && <Link to="/compare" className="btn btn-dark fixed bottom-20 left-4 z-20 shadow-lg md:bottom-4">Compare ({comparing})</Link>}

      <footer className="mt-16 bg-beige">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr_1.4fr]">
          <div>
            <p className="font-display text-xl">MY CLOTHING</p>
            <p className="mt-2 text-sm text-ink/70">A clothing marketplace for independent sellers.{DEMO && ' Demo project with sample data.'}</p>
            <a className="link mt-2 block text-sm" href={`mailto:${catalog.settings.supportEmail}`}>{catalog.settings.supportEmail}</a>
          </div>
          {[['Shop', nav], ['Help', help], ['Company', company]].map(([title, links]) => (
            <div key={title}>
              <h2 className="mb-3">{title}</h2>
              <ul className="space-y-1.5 text-sm">{links.map(([l, to]) => <li key={l}><Link to={to} className="link !font-normal">{l}</Link></li>)}</ul>
            </div>
          ))}
          <form onSubmit={subscribe} noValidate>
            <h2 className="mb-3">Newsletter</h2>
            <p className="mb-2 text-sm">New arrivals and offers, once a week.</p>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" aria-label="Email address" />
            <button className="btn btn-dark mt-2">Subscribe</button>
          </form>
        </div>
        <div className="border-t border-ink/10"><div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-4 py-4 text-xs"><p>© {today().slice(0, 4)} MY CLOTHING</p><p>We accept {catalog.paymentMethods.map((m) => METHODS[m]).join(', ')}</p></div></div>
      </footer>
    </div>
  )
}
