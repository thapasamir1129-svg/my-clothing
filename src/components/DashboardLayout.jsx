import { Link, useNavigate } from 'react-router-dom'
import { FiLogOut } from 'react-icons/fi'
import { useStore } from '../store/store.jsx'

export default function DashboardLayout({ role, base, items, current, title, badge, children }) {
  const { user, run, confirm } = useStore()
  const go = useNavigate()
  const out = () => confirm('Log out of your account?', () => { run((d) => { d.session = null }, 'Logged out.'); go('/') })
  return (
    <div className="min-h-screen bg-mist">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <Link to="/" className="mr-auto font-display text-lg tracking-wide sm:text-xl">MY CLOTHING <span className="font-sans text-sm text-ink/60">{role}</span></Link>
          {badge}
          <span className="hidden text-sm sm:inline">{user?.name}</span>
          <Link to="/" className="btn btn-light btn-sm">View store</Link>
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl flex-col gap-4 p-4 lg:flex-row">
        <nav aria-label={`${role} menu`} className="flex gap-1 overflow-x-auto lg:w-60 lg:shrink-0 lg:flex-col">
          {items.map(([key, label, Icon]) => (
            <Link key={key} to={key === 'overview' ? base : `${base}/${key}`} aria-current={current === key ? 'page' : undefined}
              className="flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm hover:bg-white aria-[current=page]:bg-ink aria-[current=page]:text-white">
              <Icon className="shrink-0" /> {label}
            </Link>
          ))}
          <button onClick={out} className="flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-left text-sm text-red-700 hover:bg-white"><FiLogOut /> Logout</button>
        </nav>
        <main className="min-w-0 flex-1">
          <h1 className="mb-4 text-3xl">{title}</h1>
          {children}
        </main>
      </div>
    </div>
  )
}
