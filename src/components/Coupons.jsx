import { useStore } from '../store/store.jsx'
import { uid, money } from '../lib/utils.js'
import { Badge, Field, Submit, Table, useForm } from './ui.jsx'

// sellerId '' means the admin view: every coupon, and new ones apply to the whole marketplace.
export default function Coupons({ sellerId = '' }) {
  const { db, run, confirm } = useStore()
  const admin = !sellerId
  const list = db.coupons.filter((c) => admin || c.sellerId === sellerId)
  const blank = { code: '', type: 'percent', value: '', min: '0' }
  const form = useForm(blank, {
    code: (v) => (/^[A-Za-z0-9]{4,12}$/.test(v.trim()) ? '' : 'Use 4 to 12 letters or numbers.'),
    value: (v, all) => (Number(v) > 0 && (all.type !== 'percent' || Number(v) <= 90) ? '' : 'Enter a value above 0 (percent can be up to 90).'),
    min: 'whole',
  })
  const add = (v) => {
    const code = v.code.trim().toUpperCase()
    const ok = run((d) => {
      if (d.coupons.some((c) => c.code === code)) throw new Error('That coupon code already exists.')
      d.coupons.push({ id: uid('c'), code, type: v.type, value: Number(v.value), min: Number(v.min), sellerId, active: true })
    }, 'Coupon created.')
    if (ok) form.setValues(blank)
  }
  const mine = (c) => admin || c.sellerId === sellerId
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
      <Table empty="No coupons yet" head={['Code', 'Discount', 'Minimum order', 'Applies to', 'Status', '']} rows={list.map((c) => ({
        key: c.id,
        cells: [<b>{c.code}</b>, c.type === 'percent' ? `${c.value}%` : money(c.value), money(c.min), c.sellerId ? db.sellers.find((s) => s.id === c.sellerId)?.shopName : 'Whole marketplace', <Badge>{c.active ? 'Active' : 'Suspended'}</Badge>,
          mine(c) && <span className="flex gap-2">
            <button className="btn btn-light btn-sm" onClick={() => run((d) => { const x = d.coupons.find((k) => k.id === c.id); x.active = !x.active }, 'Coupon updated.')}>{c.active ? 'Turn off' : 'Turn on'}</button>
            <button className="btn btn-danger btn-sm" onClick={() => confirm(`Delete coupon ${c.code}?`, () => run((d) => { d.coupons = d.coupons.filter((k) => k.id !== c.id) }, 'Coupon deleted.'))}>Delete</button>
          </span>],
      }))} />
      <form noValidate onSubmit={form.submit(add)} className="card space-y-3">
        <h2 className="text-xl">New coupon</h2>
        <Field form={form} name="code" label="Code" placeholder="SAVE15" />
        <Field form={form} name="type" label="Type" options={['percent', 'flat']} />
        <Field form={form} name="value" label={form.values.type === 'percent' ? 'Percent off' : 'Rupees off'} type="number" />
        <Field form={form} name="min" label="Minimum order (Rs.)" type="number" />
        <Submit form={form}>Create coupon</Submit>
      </form>
    </div>
  )
}
