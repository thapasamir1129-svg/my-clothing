import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { FiBell, FiHeart, FiMenu, FiSearch, FiShoppingBag, FiUser, FiX } from 'react-icons/fi'
import { useStore } from '../store/store.jsx'
import { rules, today } from '../lib/utils.js'

const nav = [['Home', '/'], ['Shop', '/shop'], ['Men', '/shop?gender=Men'], ['Women', '/shop?gender=Women'], ['Kids', '/shop?gender=Kids'], ['Accessories', '/category/Accessories']]

function Search({ onDone }) {
  const [q, setQ] = useState('')
  const go = useNavigate()
  return (
    <form role="search" className="relative w-full" onSubmit={(e) => { e.preventDefault(); go(`/shop?q=${encodeURIComponent(q.trim())}`); onDone?.() }}>
      <FiSearch className="absolute top-3 left-3 text-ink/40" />
      <input className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clothes, brands, shops" aria-label="Search products" />
    </form>
  )
}

export const dashboardPath = (user) => (user?.role === 'admin' ? '/admin' : user?.role === 'seller' ? '/seller' : user ? '/account' : '/login')

export default function ShopLayout() {
  const { db, user, run, toast } = useStore()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const count = db.cart.reduce((n, l) => n + l.qty, 0)
  const unread = user ? db.notifications.filter((n) => n.to === user.id && !n.read).length : 0
  const icon = 'relative rounded-full p-2 hover:bg-mist'
  const badge = (n) => n > 0 && <span className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-ink px-1 text-[10px] text-white">{n}</span>

  const subscribe = (e) => {
    e.preventDefault()
    const problem = rules.email(email)
    if (problem) return toast(problem, true)
    run((d) => { if (!d.subscribers.includes(email)) d.subscribers.push(email) }, 'You are subscribed.')
    setEmail('')
  }

  return (
    <div className="flex min-h-screen flex-col">
      {db.settings.announcement && <p className="bg-ink px-4 py-1.5 text-center text-xs text-white">{db.settings.announcement}</p>}
      <header className="sticky top-0 z-30 border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3">
          <button className={`${icon} lg:hidden`} onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>{open ? <FiX /> : <FiMenu />}</button>
          <Link to="/" className="mr-auto whitespace-nowrap font-display text-lg tracking-wide sm:text-2xl">MY CLOTHING</Link>
          <div className="hidden w-80 md:block"><Search /></div>
          <Link to="/seller/register" className="btn btn-light btn-sm hidden sm:inline-flex">Become a Seller</Link>
          {user?.role === 'customer' && <Link to="/account/notifications" className={icon} aria-label="Notifications"><FiBell />{badge(unread)}</Link>}
          <Link to={dashboardPath(user)} className={`${icon} flex items-center gap-1 text-sm`} aria-label={user ? 'My account' : 'Login or register'}>
            <FiUser /><span className="hidden xl:inline">{user ? user.name.split(' ')[0] : 'Login / Register'}</span>
          </Link>
          <Link to="/wishlist" className={icon} aria-label="Wishlist"><FiHeart />{badge(user?.wishlist.length)}</Link>
          <Link to="/cart" className={icon} aria-label="Cart"><FiShoppingBag />{badge(count)}</Link>
        </div>
        <nav className={`${open ? 'flex' : 'hidden'} mx-auto max-w-7xl flex-col gap-1 px-4 pb-3 lg:flex lg:flex-row lg:gap-8`}>
          <div className="mb-2 md:hidden"><Search onDone={() => setOpen(false)} /></div>
          {nav.map(([label, to]) => <NavLink key={label} to={to} onClick={() => setOpen(false)} className="py-1 text-sm hover:underline underline-offset-8">{label}</NavLink>)}
          <NavLink to="/seller/register" onClick={() => setOpen(false)} className="py-1 text-sm sm:hidden">Become a Seller</NavLink>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6"><Outlet /></main>

      {db.compare.length > 0 && <Link to="/compare" className="btn btn-dark fixed bottom-4 left-4 z-20 shadow-lg">Compare ({db.compare.length})</Link>}

      <footer className="mt-16 bg-beige">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-display text-xl">MY CLOTHING</p>
            <p className="mt-2 text-sm text-ink/70">A clothing marketplace for independent sellers. Demo project with sample data.</p>
            <p className="mt-2 text-sm">{db.settings.supportEmail}</p>
          </div>
          {[['Shop', nav.slice(1)], ['Help', [['FAQ', '/faq'], ['Contact us', '/contact'], ['About us', '/about'], ['Privacy policy', '/privacy'], ['Terms and conditions', '/terms']]]].map(([title, links]) => (
            <div key={title}>
              <h2 className="mb-3">{title}</h2>
              <ul className="space-y-1.5 text-sm">{links.map(([l, to]) => <li key={l}><Link to={to} className="hover:underline">{l}</Link></li>)}</ul>
            </div>
          ))}
          <form onSubmit={subscribe} noValidate>
            <h2 className="mb-3">Newsletter</h2>
            <p className="mb-2 text-sm">New arrivals and offers, once a week.</p>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" aria-label="Email address" />
            <button className="btn btn-dark mt-2">Subscribe</button>
          </form>
        </div>
        <p className="border-t border-ink/10 py-4 text-center text-xs">© {today().slice(0, 4)} MY CLOTHING</p>
      </footer>
    </div>
  )
}
