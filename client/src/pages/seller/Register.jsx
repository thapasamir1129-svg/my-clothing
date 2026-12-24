import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { register } from '../../features/auth/authSlice.js'
import { useStore } from '../../store/store.jsx'
import { api } from '../../api/client.js'
import { useCatalogActions } from '../../features/catalog/useCatalogActions.js'
import { Field, useForm } from '../../components/ui.jsx'
import { FiLoader } from 'react-icons/fi'

const TYPES = ['Individual seller', 'Retail shop', 'Boutique', 'Manufacturer', 'Wholesaler']
const STEPS = [
  ['Personal information', ['name', 'email', 'phone', 'password', 'confirm']],
  ['Business information', ['shopName', 'address', 'type', 'pan', 'description']],
  ['Payment information', ['bankName', 'holder', 'account', 'esewa', 'khalti']],
  ['Verification', ['agree']],
]
const optionalPhone = (v) => (!v || /^9[678]\d{8}$/.test(v) ? '' : 'Enter a valid 10-digit mobile number.')

export default function SellerRegister() {
  const { user, shop, confirm, attempt, logOut } = useStore()
  const { send } = useCatalogActions()
  const dispatch = useDispatch()
  const go = useNavigate()
  const hasAccount = user?.role === 'seller' && !shop // registered, but the application was not finished
  const start = hasAccount ? 1 : 0
  const [step, setStep] = useState(start)
  const [sending, setSending] = useState(false)
  const form = useForm({
    name: '', email: '', phone: '', password: '', confirm: '', shopName: '', address: '', type: TYPES[1], pan: '', description: '',
    bankName: '', holder: '', account: '', esewa: '', khalti: '', mobile: '', agree: false,
  }, {
    name: 'required', email: 'email', phone: 'phone', password: 'password', confirm: (v, a) => (v === a.password ? '' : 'Passwords do not match.'),
    shopName: 'required', address: 'required', pan: 'pan', description: 'required',
    bankName: 'required', holder: 'required', account: (v) => (/^\d{8,20}$/.test(v || '') ? '' : 'Enter 8 to 20 digits.'), esewa: optionalPhone, khalti: optionalPhone,
    agree: (v) => (v ? '' : 'Accept the seller agreement to continue.'),
  })
  const v = form.values

  if (user && !hasAccount && !sending) return (
    <div className="card mx-auto max-w-md text-center">
      <h1 className="text-2xl">You are logged in</h1>
      <p className="mt-2 text-sm">Seller accounts are separate from customer accounts. Log out to register a new seller account.</p>
      <button className="btn btn-dark mt-4" onClick={() => confirm('Log out and register as a seller?', logOut)}>Log out</button>
      <Link className="btn btn-light mt-4 ml-2" to={user.role === 'seller' ? '/seller' : '/'}>{user.role === 'seller' ? 'Open my seller area' : 'Back to store'}</Link>
    </div>
  )

  const submit = async (e) => {
    e.preventDefault()
    if (sending) return
    if (step < 3) { if (await form.validate(STEPS[step][1])) setStep(step + 1); return }
    for (let i = start; i < 3; i++) if (!(await form.validate(STEPS[i][1]))) return setStep(i)
    if (!(await form.validate(['agree']))) return
    setSending(true)
    const { name, email, phone, password } = v
    if (!hasAccount && !(await attempt(() => dispatch(register({ name, email, phone, password, role: 'seller' })), '', form))) {
      setSending(false)
      return setStep(0) // the details the server checks are on the first step
    }
    const { shopName, address, type, pan, description, bankName, holder, account, esewa, khalti, mobile } = v
    const sent = await send(() => api.post('/seller/apply', { shopName, address, type, pan, description, bank: { bankName, holder, account, esewa, khalti, mobile } }), 'Application submitted.')
    if (sent) return go('/seller')
    setSending(false)
  }

  const review = [
    ['Name', v.name], ['Email', v.email], ['Mobile', v.phone], ['Shop', v.shopName], ['Address', v.address], ['Business type', v.type], ['PAN', v.pan],
    ['Bank', `${v.bankName}, ${v.holder}`], ['Account', `ending ${v.account.slice(-4)}`], ['eSewa', v.esewa || '—'], ['Khalti', v.khalti || '—'], ['Mobile banking', v.mobile || '—'],
  ]
  return (
    <form noValidate onSubmit={submit} className="mx-auto max-w-2xl">
      <h1 className="text-3xl sm:text-4xl">Become a seller</h1>
      <ol className="my-5 grid grid-cols-4 gap-2 text-xs">
        {STEPS.map(([t], i) => <li key={t} aria-current={i === step ? 'step' : undefined} className={`border-t-4 pt-1 ${i <= step ? 'border-ink' : 'border-ink/15'} ${i === step ? 'font-medium' : ''}`}>Step {i + 1}<br />{t}</li>)}
      </ol>
      <p className="mb-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Demo only. Do not enter a real PAN number, bank account or documents. This is a portfolio project.</p>
      <div className="card grid gap-3 sm:grid-cols-2">
        {step === 0 && <>
          <Field form={form} name="name" label="Full name" className="sm:col-span-2" />
          <Field form={form} name="email" label="Email address" type="email" />
          <Field form={form} name="phone" label="Mobile number" inputMode="numeric" />
          <Field form={form} name="password" label="Password" type="password" />
          <Field form={form} name="confirm" label="Confirm password" type="password" />
        </>}
        {step === 1 && <>
          <Field form={form} name="shopName" label="Business / shop name" />
          <Field form={form} name="type" label="Business type" options={TYPES} />
          <Field form={form} name="address" label="Shop address" className="sm:col-span-2" />
          <Field form={form} name="pan" label="PAN number" inputMode="numeric" />
          <Field form={form} name="description" label="Business description" rows={3} className="sm:col-span-2" />
        </>}
        {step === 2 && <>
          <Field form={form} name="bankName" label="Bank name" />
          <Field form={form} name="holder" label="Account holder name" />
          <Field form={form} name="account" label="Bank account number" inputMode="numeric" className="sm:col-span-2" />
          <Field form={form} name="esewa" label="eSewa number (optional)" />
          <Field form={form} name="khalti" label="Khalti number (optional)" />
          <Field form={form} name="mobile" label="Mobile banking details (optional)" className="sm:col-span-2" />
        </>}
        {step === 3 && <>
          <h2 className="text-xl sm:col-span-2">Review your application</h2>
          <dl className="grid gap-x-4 gap-y-1 text-sm sm:col-span-2 sm:grid-cols-[10rem_1fr]">{review.map(([k, val]) => <div key={k} className="contents"><dt className="text-ink/60">{k}</dt><dd className="break-words">{val}</dd></div>)}</dl>
          <div className="rounded-xl bg-mist p-3 text-sm sm:col-span-2">
            <b>Seller agreement.</b> I confirm the details above are true. I will sell genuine products, ship accepted orders on time, honour the return policy and accept a marketplace commission on each sale.
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={v.agree} onChange={(e) => form.set('agree', e.target.checked)} /> I accept the seller agreement</label>
          {form.errors.agree && <p className="text-xs text-red-700 sm:col-span-2">{form.errors.agree}</p>}
        </>}
      </div>
      <div className="mt-4 flex justify-between">
        <button type="button" className="btn btn-light" disabled={step <= start} onClick={() => setStep(step - 1)}>Back</button>
        <button className="btn btn-dark" disabled={sending}>{sending && <FiLoader className="animate-spin" />}{step < 3 ? 'Next' : 'Submit application'}</button>
      </div>
    </form>
  )
}
