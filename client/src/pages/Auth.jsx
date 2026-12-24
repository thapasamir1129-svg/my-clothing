import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { useStore } from '../store/store.jsx'
import { Field, Submit, useForm } from '../components/ui.jsx'
import { login, register, requestReset, resetPassword } from '../features/auth/authSlice.js'
import { dashboardPath } from '../layouts/ShopLayout.jsx'

const demos = [['Customer', 'customer@myclothing.test', 'customer123'], ['Seller', 'seller@myclothing.test', 'seller123'], ['Pending seller', 'pending@myclothing.test', 'seller123'], ['Admin', 'admin@myclothing.test', 'admin123']]
const samePassword = (v, all) => (v === all.password ? '' : 'Passwords do not match.')

function Login({ done }) {
  const { attempt } = useStore()
  const dispatch = useDispatch()
  const form = useForm({ email: '', password: '' }, { email: 'email', password: 'required' })
  const submit = async (v) => { const user = await attempt(() => dispatch(login(v)), 'Logged in.', form); if (user) done(user) }
  return (
    <form noValidate className="space-y-3" onSubmit={form.submit(submit)}>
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

const titles = { login: 'Log in', register: 'Register', forgot: 'Forgot password', reset: 'Choose a new password' }
const forms = { login: Login, register: Register, forgot: Forgot, reset: Reset }

export default function Auth({ mode }) {
  const go = useNavigate()
  const { from, code } = useLocation().state || {}
  const { user } = useStore()
  // Already logged in when the page opened, rather than logging in just now.
  const [was] = useState(!!user)
  const done = (u) => go(u.role === 'customer' && from ? from : dashboardPath(u), { replace: true, state: { code } })
  const Form = forms[mode]
  if (user && was && mode !== 'reset') return <div className="card mx-auto max-w-md text-center"><p>You are logged in as {user.name}.</p><Link className="btn btn-dark mt-4" to={dashboardPath(user)}>Open my account</Link></div>
  return (
    <div className="card mx-auto max-w-md">
      <h1 className="mb-4 text-3xl">{titles[mode]}</h1>
      <Form done={done} />
      <p className="mt-4 flex flex-wrap justify-between gap-2 text-sm">
        {mode !== 'login' && <Link className="link" to="/login" state={{ from, code }}>Log in</Link>}
        {mode !== 'register' && <Link className="link" to="/register" state={{ from, code }}>Create an account</Link>}
        {mode === 'login' && <Link className="link" to="/forgot-password">Forgot password?</Link>}
      </p>
    </div>
  )
}
