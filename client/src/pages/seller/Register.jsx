import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { register } from '../../features/auth/authSlice.js'
import { useStore } from '../../store/store.jsx'
import * as act from '../../store/actions.js'
import { Field, useForm } from '../../components/ui.jsx'
import { readImage } from '../../lib/utils.js'
import { FiLoader } from 'react-icons/fi'

const TYPES = ['Individual seller', 'Retail shop', 'Boutique', 'Manufacturer', 'Wholesaler']
const STEPS = [
  ['Personal information', ['name', 'email', 'phone', 'password', 'confirm']],
  ['Business information', ['shopName', 'address', 'type', 'pan', 'panFile', 'description']],
  ['Payment information', ['bankName', 'holder', 'account', 'esewa', 'khalti']],
  ['Verification', ['agree']],
]
const optionalPhone = (v) => (!v || /^9[678]\d{8}$/.test(v) ? '' : 'Enter a valid 10-digit mobile number.')

function FileField({ form, name, label, accept, image }) {
  const { toast } = useStore()
  const value = form.values[name]
  const pick = async (e) => {
    const f = e.target.files[0]
    if (!f) return
    try {
      if (image) form.set(name, await readImage(f, 300))
      else if (f.size > 5 * 1024 * 1024) throw new Error('File must be under 5 MB.')
      else form.set(name, f.name)
    } catch (err) { toast(err.message, true) }
  }
  return (
    <label className="block text-sm font-medium">{label}
      <input type="file" accept={accept} onChange={pick} className="input mt-1" />
      {value && (image ? <img src={value} alt="" className="mt-2 h-16 rounded-lg" /> : <span className="mt-1 block text-xs font-normal text-green-800">Selected: {value}</span>)}
      {form.errors[name] && <span className="mt-1 block text-xs font-normal text-red-700">{form.errors[name]}</span>}
    </label>
  )
}

export default function SellerRegister() {
  const { user, run, confirm, attempt, logOut } = useStore()
  const dispatch = useDispatch()
  const go = useNavigate()
  const [step, setStep] = useState(0)
  const [sending, setSending] = useState(false)
  const form = useForm({
    name: '', email: '', phone: '', password: '', confirm: '', shopName: '', address: '', type: TYPES[1], pan: '', panFile: '', logo: '', description: '',
    bankName: '', holder: '', account: '', esewa: '', khalti: '', mobile: '', qr: '', agree: false,
  }, {
    name: 'required', email: 'email', phone: 'phone', password: 'password', confirm: (v, a) => (v === a.password ? '' : 'Passwords do not match.'),
    shopName: 'required', address: 'required', pan: 'pan', panFile: (v) => (v ? '' : 'Upload your PAN certificate.'), description: 'required',
    bankName: 'required', holder: 'required', account: (v) => (/^\d{8,20}$/.test(v || '') ? '' : 'Enter 8 to 20 digits.'), esewa: optionalPhone, khalti: optionalPhone,
    agree: (v) => (v ? '' : 'Accept the seller agreement to continue.'),
  })
  const v = form.values

  if (user && !sending) return (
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
    for (let i = 0; i < 3; i++) if (!(await form.validate(STEPS[i][1]))) return setStep(i)
    if (!(await form.validate(['agree']))) return
    setSending(true)
    const { name, email, phone, password } = v
    const made = await attempt(() => dispatch(register({ name, email, phone, password, role: 'seller' })), '', form)
    if (made && run((d) => act.applySeller(d, v), 'Application submitted.')) return go('/seller')
    setSending(false)
    if (!made) setStep(0) // the details the server checks are on the first step
  }

  const review = [
    ['Name', v.name], ['Email', v.email], ['Mobile', v.phone], ['Shop', v.shopName], ['Address', v.address], ['Business type', v.type], ['PAN', v.pan], ['PAN certificate', v.panFile],
    ['Bank', `${v.bankName}, ${v.holder}`], ['Account', `ending ${v.account.slice(-4)}`], ['eSewa', v.esewa || '—'], ['Khalti', v.khalti || '—'], ['Mobile banking', v.mobile || '—'],
  ]
  return (
    <form noValidate onSubmit={submit} className="mx-auto max-w-2xl">
      <h1 className="text-3xl sm:text-4xl">Become a seller</h1>
      <ol className="my-5 grid grid-cols-4 gap-2 text-xs">
        {STEPS.map(([t], i) => <li key={t} aria-current={i === step ? 'step' : undefined} className={`border-t-4 pt-1 ${i <= step ? 'border-ink' : 'border-ink/15'} ${i === step ? 'font-medium' : ''}`}>Step {i + 1}<br />{t}</li>)}
      </ol>
      <p className="mb-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Demo only. Do not enter a real PAN number, bank account or documents. Everything stays in this browser.</p>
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
          <FileField form={form} name="panFile" label="PAN certificate (PDF or image)" accept="image/*,.pdf" />
          <FileField form={form} name="logo" label="Shop logo (optional)" accept="image/*" image />
          <Field form={form} name="description" label="Business description" rows={3} className="sm:col-span-2" />
        </>}
        {step === 2 && <>
          <Field form={form} name="bankName" label="Bank name" />
          <Field form={form} name="holder" label="Account holder name" />
          <Field form={form} name="account" label="Bank account number" inputMode="numeric" className="sm:col-span-2" />
          <Field form={form} name="esewa" label="eSewa number (optional)" />
          <Field form={form} name="khalti" label="Khalti number (optional)" />
          <Field form={form} name="mobile" label="Mobile banking details (optional)" className="sm:col-span-2" />
          <FileField form={form} name="qr" label="Payment QR code (optional)" accept="image/*" image />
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
        <button type="button" className="btn btn-light" disabled={!step} onClick={() => setStep(step - 1)}>Back</button>
        <button className="btn btn-dark" disabled={sending}>{sending && <FiLoader className="animate-spin" />}{step < 3 ? 'Next' : 'Submit application'}</button>
      </div>
    </form>
  )
}
