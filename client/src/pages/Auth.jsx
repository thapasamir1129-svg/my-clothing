import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { useStore } from '../store/store.jsx'
import { Field, Submit, useForm } from '../components/ui.jsx'
import { login, register, requestReset, resetPassword } from '../features/auth/authSlice.js'
import { dashboardPath, landingPath } from '../features/auth/landing.js'
import { DEMO } from '../lib/live.js'

const SellerRegister = lazy(() => import('./seller/Register.jsx')) // most shoppers never open it

const demos = {
  customer: [['Customer', 'customer@myclothing.test', 'customer123'], ['Admin', 'admin@myclothing.test', 'admin123']],
  seller: [['Seller', 'seller@myclothing.test', 'seller123'], ['Pending seller', 'pending@myclothing.test', 'seller123']],
}
const samePassword = (v, all) => (v === all.password ? '' : 'Passwords do not match.')

function Login({ done, type }) {
  const { attempt } = useStore()
  const dispatch = useDispatch()
  const form = useForm({ email: '', password: '' }, { email: 'email', password: 'required' })
  useEffect(() => { form.set('email', form.values.email) }, [type]) // the typed email stays, "choose Seller" goes
  // The server compares type with the saved account. The answer, not this choice, decides where to go.
  const submit = async (v) => { const user = await attempt(() => dispatch(login({ ...v, role: type })), 'Logged in.', form); if (user) done(user) }
  return (
    <form noValidate className="space-y-3" onSubmit={form.submit(submit)}>
      <Field form={form} name="email" label="Email" type="email" autoComplete="email" />
      <Field form={form} name="password" label="Password" type="password" autoComplete="current-password" />
      <Submit form={form} className="w-full">Log in</Submit>
      {DEMO && <div className="rounded-xl bg-mist p-3 text-xs">
        <p className="mb-2">Demo accounts (click to fill). Everybody shares them, so do not enter real details:</p>
        <div className="flex flex-wrap gap-2">{demos[type].map(([l, email, password]) => <button type="button" key={l} className="btn btn-light btn-sm" onClick={() => form.setValues({ email, password })}>{l}</button>)}</div>
      </div>}
    </form>
  )
}

function Register({ done }) {
  const { attempt } = useStore()
  const dispatch = useDispatch()
  const form = useForm({ name: '', email: '', phone: '', password: '', confirm: '' }, { name: 'required', email: 'email', phone: 'phone', password: 'password', confirm: samePassword })
  const submit = async ({ confirm, ...v }) => { const user = await attempt(() => dispatch(register(v)), 'Account created.', form); if (user) done(user) }
  return (
    <form noValidate className="space-y-3" onSubmit={form.submit(submit)}>
      <Field form={form} name="name" label="Full name" autoComplete="name" />
      <Field form={form} name="email" label="Email" type="email" autoComplete="email" />
      <Field form={form} name="phone" label="Mobile number" inputMode="numeric" autoComplete="tel-national" />
      <Field form={form} name="password" label="Password (at least 8 characters)" type="password" autoComplete="new-password" />
      <Field form={form} name="confirm" label="Confirm password" type="password" autoComplete="new-password" />
      <Submit form={form} className="w-full">Create account</Submit>
    </form>
  )
}

function Forgot() {
  const { attempt } = useStore()
  const dispatch = useDispatch()
  const [sent, setSent] = useState(false)
  const form = useForm({ email: '' }, { email: 'email' })
  if (sent) return <p role="status" className="text-sm">If an account uses that email, we have sent it a link to choose a new password. The link works for 30 minutes.</p>
  return (
    <form noValidate className="space-y-3" onSubmit={form.submit(async (v) => { if (await attempt(() => dispatch(requestReset(v)), '', form)) setSent(true) })}>
      <p className="text-sm">Enter your email and we will send you a link to choose a new password.</p>
      <Field form={form} name="email" label="Email" type="email" autoComplete="email" />
      <Submit form={form} className="w-full">Send reset link</Submit>
    </form>
  )
}

function Reset() {
  const { attempt } = useStore()
  const dispatch = useDispatch()
  const go = useNavigate()
  const token = useLocation().hash.slice(1)
  const form = useForm({ password: '', confirm: '' }, { password: 'password', confirm: samePassword })
  if (!token) return <p className="text-sm">This link is not complete. <Link className="link underline" to="/forgot-password">Ask for a new one</Link>.</p>
  const submit = async (v) => { if (await attempt(() => dispatch(resetPassword({ token, password: v.password })), 'Password changed. You can now log in.', form)) go('/login', { replace: true }) }
  return (
    <form noValidate className="space-y-3" onSubmit={form.submit(submit)}>
      <Field form={form} name="password" label="New password (at least 8 characters)" type="password" autoComplete="new-password" />
      <Field form={form} name="confirm" label="Confirm new password" type="password" autoComplete="new-password" />
      <Submit form={form} className="w-full">Save new password</Submit>
    </form>
  )
}

const titles = { login: { customer: 'Customer login', seller: 'Seller login' }, register: { customer: 'Create your account', seller: 'Register as Seller' }, forgot: 'Forgot password', reset: 'Choose a new password' }
const forms = { login: Login, register: Register, forgot: Forgot, reset: Reset }

// Two joined choices. Links, so each has its own address that can be shared.
const Choice = ({ label, items }) => (
  <nav aria-label={label} className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-mist p-1 text-center text-sm font-medium">
    {items.map(([text, to, current, state]) => <Link key={text} to={to} state={state} replace aria-current={current ? 'page' : undefined} className="rounded-lg px-3 py-2 aria-[current]:bg-ink aria-[current]:text-white">{text}</Link>)}
  </nav>
)

export default function Auth({ mode }) {
  const go = useNavigate()
  const { from, code } = useLocation().state || {}
  const { user, shop, confirm, logOut } = useStore()
  const type = useSearchParams()[0].get('type') === 'seller' ? 'seller' : 'customer'
  // Already logged in when the page opened, rather than logging in just now.
  const [was, setWas] = useState(!!user)
  const done = (u) => go(landingPath(u, from), { replace: true, state: { code } })
  const both = mode === 'login' || mode === 'register'
  const path = (m, t = type) => `/${m}${t === 'seller' ? '?type=seller' : ''}`
  const asSeller = mode === 'register' && type === 'seller'
  const unfinished = asSeller && user?.role === 'seller' && !shop // registered, but the shop details were never sent
  const Form = asSeller ? SellerRegister : forms[mode]

  if (user && was && !unfinished && mode !== 'reset') return (
    <div className="card mx-auto max-w-md text-center">
      <p>You are logged in as {user.name}.</p>
      <p className="mt-2 text-sm">Customer and seller accounts are separate. Log out to use another account.</p>
      <Link className="btn btn-dark mt-4" to={dashboardPath(user)}>Open my account</Link>
      <button className="btn btn-light mt-4 ml-2" onClick={() => confirm('Log out of this account?', async () => { if (await logOut()) setWas(false) })}>Log out</button>
    </div>
  )
  const state = { from, code }
  return (
    <div className={`card mx-auto ${asSeller ? 'max-w-2xl' : 'max-w-md'}`}>
      {both && !unfinished && <>
        <Choice label="Account type" items={[['Customer', path(mode, 'customer'), type === 'customer', state], ['Seller', path(mode, 'seller'), type === 'seller', state]]} />
        <Choice label="Log in or create an account" items={[['Log in', path('login'), mode === 'login', state], ['Create account', path('register'), mode === 'register', state]]} />
      </>}
      <h1 className="mt-5 mb-4 text-3xl">{both ? titles[mode][type] : titles[mode]}</h1>
      <Suspense fallback={<p className="p-6 text-center">Loading…</p>}><Form done={done} type={type} /></Suspense>
      <p className="mt-4 text-sm">
        {mode === 'login' && <Link className="link" to={path('forgot-password')}>Forgot password?</Link>}
        {!both && <Link className="link" to={path('login')}>Back to log in</Link>}
      </p>
    </div>
  )
}
