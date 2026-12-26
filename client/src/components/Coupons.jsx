import { useState } from 'react'
import { api } from '../api/client.js'
import { day } from '../features/orders/orders.js'
import { useApi } from '../lib/useApi.js'
import { money, niceDate } from '../lib/utils.js'
import { useStore } from '../store/store.jsx'
import { Badge, Field, Submit, Table, useForm } from './ui.jsx'
import Waiting from './Waiting.jsx'

const blank = { code: '', type: 'percent', value: '', min: '0', maxUses: '', until: '' }
const status = (c) => (!c.active ? 'Suspended' : c.endsAt && new Date(c.endsAt) < new Date() ? 'Ended' : c.maxUses && c.used >= c.maxUses ? 'Used up' : 'Active')

// base '/admin' shows every coupon, and new ones apply to the whole marketplace. '/seller' shows only the shop's own.
export default function Coupons({ base }) {
  const { attempt, confirm } = useStore()
  const list = useApi(`${base}/coupons`)
  const [busy, setBusy] = useState(false)
  const form = useForm(blank, {
    code: (v) => (/^[A-Za-z0-9]{4,12}$/.test(v.trim()) ? '' : 'Use 4 to 12 letters or numbers.'),
    value: (v, all) => (Number.isInteger(Number(v)) && Number(v) > 0 && (all.type !== 'percent' || Number(v) <= 90) ? '' : 'Enter a whole number above 0 (percent can be up to 90).'),
    min: 'whole', maxUses: (v) => (!v || (Number.isInteger(Number(v)) && Number(v) > 0) ? '' : 'Enter a whole number, or leave blank.'),
  })
  const add = async (v) => {
    const body = {
      code: v.code, type: v.type, value: Number(v.value) * (v.type === 'flat' ? 100 : 1), min: Number(v.min) * 100,
      maxUses: v.maxUses ? Number(v.maxUses) : null, endsAt: v.until ? `${v.until}T23:59:59+05:45` : null,
    }
    if (!(await attempt(() => api.post(`${base}/coupons`, body), 'Coupon created.', form))) return
    form.setValues(blank)
    list.reload()
  }
  const change = async (request, message) => { setBusy(true); await attempt(request, message); setBusy(false); list.reload() }
  if (!list.data) return <Waiting on={list} title="Coupons could not be loaded" />
  const wait = busy || list.reloading
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
      <Table empty="No coupons yet" head={['Code', 'Discount', 'Minimum order', 'Applies to', 'Used', 'Last day', 'Status', '']} rows={list.data.map((c) => ({
        key: c.id,
        cells: [<b>{c.code}</b>, c.type === 'percent' ? `${c.value}%` : money(c.value / 100), money(c.min / 100), c.shop || 'Whole marketplace', c.maxUses ? `${c.used} of ${c.maxUses}` : c.used, c.endsAt ? niceDate(day(c.endsAt)) : '—', <Badge>{status(c)}</Badge>,
          <span className="flex gap-2">
            <button className="btn btn-light btn-sm" disabled={wait} onClick={() => change(() => api.patch(`${base}/coupons/${c.id}`, { active: !c.active }), 'Coupon updated.')}>{c.active ? 'Turn off' : 'Turn on'}</button>
            <button className="btn btn-danger btn-sm" disabled={wait} onClick={() => confirm(`Delete coupon ${c.code}?`, () => change(() => api.delete(`${base}/coupons/${c.id}`), 'Coupon deleted.'))}>Delete</button>
          </span>],
      }))} />
      <form noValidate onSubmit={form.submit(add)} className="card space-y-3">
        <h2 className="text-xl">New coupon</h2>
        <p className="text-xs text-ink/65">{base === '/admin' ? 'Works in every shop. The marketplace pays for the discount.' : 'Works on your products only. The discount comes out of your sales.'}</p>
        <Field form={form} name="code" label="Code" placeholder="SAVE15" />
        <Field form={form} name="type" label="Type" options={['percent', 'flat']} />
        <Field form={form} name="value" label={form.values.type === 'percent' ? 'Percent off' : 'Rupees off'} type="number" />
        <Field form={form} name="min" label="Minimum order (Rs.)" type="number" />
        <Field form={form} name="maxUses" label="Total uses allowed (optional)" type="number" />
        <Field form={form} name="until" label="Last day (optional)" type="date" />
        <Submit form={form}>Create coupon</Submit>
      </form>
    </div>
  )
}
