import { useEffect, useState } from 'react'
import { FiInbox, FiLoader, FiStar, FiX } from 'react-icons/fi'
import { rules } from '../lib/utils.js'
import { Dialog } from './Dialog.jsx'

export function useTitle(title) {
  useEffect(() => { document.title = title ? `${title} | MY CLOTHING` : 'MY CLOTHING | Clothes from independent sellers in Nepal' }, [title])
}

// Small form helper: values, per-field errors, and a short simulated loading state.
export function useForm(initial, checks = {}) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }))
    setErrors((e) => ({ ...e, [name]: '' }))
  }
  const validate = (only) => {
    const found = {}
    for (const [name, check] of Object.entries(checks)) {
      if (only && !only.includes(name)) continue
      const message = typeof check === 'string' ? rules[check](values[name]) : check(values[name], values)
      if (message) found[name] = message
    }
    setErrors(found)
    return !Object.keys(found).length
  }
  const submit = (action) => (event) => {
    event.preventDefault()
    if (busy) return
    const el = event.currentTarget
    if (!validate()) {
      setTimeout(() => el.querySelector('[aria-invalid="true"]')?.focus()) // take the shopper to the first mistake
      return
    }
    setBusy(true)
    setTimeout(() => { setBusy(false); action(values) }, 400)
  }
  return { values, errors, busy, set, setValues, validate, submit }
}

export function Field({ form, name, label, type = 'text', options, rows, className = '', ...rest }) {
  const error = form.errors[name]
  const props = {
    id: name, name, className: 'input mt-1', value: form.values[name] ?? '', 'aria-invalid': !!error, 'aria-describedby': error ? `${name}-error` : undefined,
    onChange: (e) => form.set(name, e.target.value), ...rest,
  }
  return (
    <div className={className}>
      <label className="block text-sm font-medium">
        {label}
        {options ? (
          <select {...props}>{options.map((o) => <option key={o} value={o}>{o}</option>)}</select>
        ) : rows ? <textarea rows={rows} {...props} /> : <input type={type} {...props} />}
      </label>
      {error && <span id={`${name}-error`} role="alert" className="mt-1 block text-xs text-red-700">{error}</span>}
    </div>
  )
}

export const Submit = ({ form, children, className = '' }) => (
  <button type="submit" disabled={form.busy} className={`btn btn-dark ${className}`}>
    {form.busy && <FiLoader className="animate-spin" />} {children}
  </button>
)

export function Modal({ title, onClose, children, wide }) {
  return (
    <Dialog label={title} onClose={onClose} className={`m-auto max-h-[90vh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl p-6 ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-2xl">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 hover:bg-mist"><FiX /></button>
      </div>
      {children}
    </Dialog>
  )
}

export const Empty = ({ title, text, children }) => (
  <div className="rounded-2xl bg-mist px-6 py-14 text-center">
    <FiInbox className="mx-auto mb-3 size-8 text-ink/40" />
    <p className="font-display text-xl">{title}</p>
    {text && <p className="mt-1 text-sm text-ink/60">{text}</p>}
    {children && <div className="mt-5">{children}</div>}
  </div>
)

const tones = {
  green: ['Delivered', 'Approved', 'Paid', 'Available', 'Resolved', 'Completed', 'Active', 'Refunded', 'Visible'],
  red: ['Rejected', 'Cancelled', 'Out of Stock', 'Failed', 'Suspended', 'Hidden'],
}
export const Badge = ({ children }) => {
  const tone = tones.green.includes(children) ? 'bg-green-100 text-green-800' : tones.red.includes(children) ? 'bg-red-100 text-red-800' : 'bg-beige text-ink'
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>{children}</span>
}

export const Stars = ({ value, count }) => (
  <span className="inline-flex items-center gap-1 text-xs text-ink/70">
    <FiStar aria-hidden="true" className={count === 0 ? 'text-ink/60' : 'fill-amber-500 text-amber-500'} />
    {count === 0 ? 'No reviews' : `${value.toFixed(1)}${count ? ` (${count})` : ''}`}
  </span>
)

export function Table({ head, rows, empty = 'Nothing here yet' }) {
  if (!rows.length) return <Empty title={empty} />
  return (
    <div className="overflow-x-auto rounded-2xl border border-ink/10">
      <table className="w-full text-left text-sm">
        <thead className="bg-mist">
          <tr>{head.map((h) => <th key={h} className="whitespace-nowrap px-4 py-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-ink/10">
          {rows.map((r) => (
            <tr key={r.key}>{r.cells.map((c, i) => <td key={i} className="px-4 py-3 align-middle">{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export const Stats = ({ items }) => (
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
    {items.map(([label, value]) => (
      <div key={label} className="card">
        <p className="text-sm text-ink/60">{label}</p>
        <p className="mt-1 font-display text-2xl">{value}</p>
      </div>
    ))}
  </div>
)

export function Bars({ title, data, format = (n) => n }) {
  const max = Math.max(1, ...data.map((d) => d[1]))
  return (
    <figure className="card">
      <figcaption className="mb-4 font-display text-lg">{title}</figcaption>
      {!data.length && <p className="text-sm text-ink/60">No data yet.</p>}
      <ul className="space-y-3">
        {data.map(([label, value]) => (
          <li key={label} className="text-sm">
            <div className="flex justify-between gap-3"><span className="truncate">{label}</span><span>{format(value)}</span></div>
            <div className="mt-1 h-2 rounded-full bg-mist"><div className="h-2 rounded-full bg-sand" style={{ width: `${(value / max) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </figure>
  )
}
