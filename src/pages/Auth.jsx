import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../store/store.jsx'
import * as act from '../store/actions.js'
import { Field, Submit, useForm } from '../components/ui.jsx'
import { hash } from '../lib/utils.js'
import { dashboardPath } from '../components/ShopLayout.jsx'

const demos = [['Customer', 'customer@myclothing.test', 'customer123'], ['Seller', 'seller@myclothing.test', 'seller123'], ['Pending seller', 'pending@myclothing.test', 'seller123'], ['Admin', 'admin@myclothing.test', 'admin123']]

function Login({ done }) {
  const { run } = useStore()
  const form = useForm({ email: '', password: '' }, { email: 'email', password: 'required' })
  return (
    <form noValidate className="space-y-3" onSubmit={form.submit((v) => { const u = run((d) => act.login(d, v.email, v.password), 'Logged in.'); if (u) done(u) })}>
      <Field form={form} name="email" label="Email" type="email" autoComplete="email" />
      <Field form={form} name="password" label="Password" type="password" autoComplete="current-password" />
      <Submit form={form} className="w-full">Log in</Submit>
      <div className="rounded-xl bg-mist p-3 text-xs">
        <p className="mb-2">Demo accounts (click to fill):</p>
        <div className="flex flex-wrap gap-2">{demos.map(([l, email, password]) => <button type="button" key={l} className="btn btn-light btn-sm" onClick={() => form.setValues({ email, password })}>{l}</button>)}</div>
      </div>
    </form>
  )
}

function Register({ done }) {
  const { run } = useStore()
  const form = useForm({ name: '', email: '', phone: '', password: '', confirm: '' }, {
    name: 'required', email: 'email', phone: 'phone', password: 'password', confirm: (v, all) => (v === all.password ? '' : 'Passwords do not match.'),
  })
  return (
    <form noValidate className="space-y-3" onSubmit={form.submit((v) => { const u = run((d) => act.register(d, v), 'Account created.'); if (u) done(u) })}>
      <Field form={form} name="name" label="Full name" />
      <Field form={form} name="email" label="Email" type="email" />
      <Field form={form} name="phone" label="Mobile number" inputMode="numeric" />
      <Field form={form} name="password" label="Password" type="password" />
      <Field form={form} name="confirm" label="Confirm password" type="password" />
      <Submit form={form} className="w-full">Create account</Submit>
    </form>
  )
}

function Forgot() {
  const { run } = useStore()
  const [sent, setSent] = useState(false)
  const form = useForm({ email: '', password: '' }, { email: 'email', password: 'password' })
  const reset = (v) => {
    const ok = run((d) => {
      const u = d.users.find((x) => x.email === v.email.trim().toLowerCase())
      if (!u || u.role === 'admin') throw new Error('No customer or seller account uses that email.')
      u.pass = hash(v.password)
    }, 'Password changed.')
    if (ok) setSent(true)
  }
  if (sent) return <p className="text-sm">Your password was changed. You can now log in.</p>
  return (
    <form noValidate className="space-y-3" onSubmit={form.submit(reset)}>
      <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Demo: a real site would email you a reset link first.</p>
      <Field form={form} name="email" label="Email" type="email" />
      <Field form={form} name="password" label="New password" type="password" />
      <Submit form={form} className="w-full">Reset password</Submit>
    </form>
  )
}

export default function Auth({ mode }) {
  const go = useNavigate()
  const { from, code } = useLocation().state || {}
  const { user } = useStore()
  // Already logged in when the page opened, rather than logging in just now.
  const [was] = useState(!!user)
  const done = (u) => go(u.role === 'customer' && from ? from : dashboardPath(u), { replace: true, state: { code } })
  const titles = { login: 'Log in', register: 'Register', forgot: 'Forgot password' }
  if (user && was) return <div className="card mx-auto max-w-md text-center"><p>You are logged in as {user.name}.</p><Link className="btn btn-dark mt-4" to={dashboardPath(user)}>Open my account</Link></div>
  return (
    <div className="card mx-auto max-w-md">
      <h1 className="mb-4 text-3xl">{titles[mode]}</h1>
      {mode === 'login' ? <Login done={done} /> : mode === 'register' ? <Register done={done} /> : <Forgot />}
      <p className="mt-4 flex flex-wrap justify-between gap-2 text-sm">
        {mode !== 'login' && <Link className="link" to="/login" state={{ from, code }}>Log in</Link>}
        {mode !== 'register' && <Link className="link" to="/register" state={{ from, code }}>Create an account</Link>}
        {mode === 'login' && <Link className="link" to="/forgot-password">Forgot password?</Link>}
      </p>
    </div>
  )
}
