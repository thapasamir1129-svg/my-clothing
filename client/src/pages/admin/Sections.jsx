import { useState } from 'react'
import { useAccounts } from '../../features/admin/useAccounts.js'
import { api } from '../../api/client.js'
import { useCatalogActions } from '../../features/catalog/useCatalogActions.js'
import { useStore } from '../../store/store.jsx'
import { Badge, Field, Modal, Submit, Table, useForm } from '../../components/ui.jsx'
import ProductImage from '../../components/ProductImage.jsx'
import Coupons from '../../components/Coupons.jsx'
import ProductForm from '../seller/ProductForm.jsx'
import { usePaged } from '../../lib/usePaged.jsx'
import Waiting from '../../components/Waiting.jsx'
import { useApi } from '../../lib/useApi.js'
import { money } from '../../lib/utils.js'

const shopOf = (catalog, id) => catalog.sellers.find((s) => s.id === id)
export function SellerDetails({ s }) {
  const { owner } = s
  const rows = [['Owner', owner?.name], ['Email', owner?.email], ['Mobile', owner?.phone], ['Shop', s.shopName], ['Address', s.address], ['Business type', s.type], ['PAN', s.pan],
    ['Bank', `${s.bank.bankName || '—'}, ${s.bank.holder || '—'}, account ending ${s.bank.accountLast4 || '—'}`], ['eSewa', s.bank.esewa || '—'], ['Khalti', s.bank.khalti || '—'], ['Mobile banking', s.bank.mobile || '—'], ['Applied', s.date]]
  return (
    <div className="text-sm">
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[9rem_1fr]">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-ink/60">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
      <p className="mt-3">{s.description}</p>
      {s.note && <p className="mt-3 rounded-lg bg-red-50 p-2 text-red-800">Note: {s.note}</p>}
    </div>
  )
}

function Decision({ s }) {
  const { send } = useCatalogActions()
  const review = (status, note) => send(() => api.put(`/admin/sellers/${s.id}/status`, { status, note }), `${s.shopName} ${status}.`)
  const [asking, setAsking] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const reject = async (e) => {
    e.preventDefault()
    if (!note.trim()) return setError('Tell the seller what to fix.')
    if (await review('rejected', note.trim())) setAsking(false)
  }
  return (
    <span className="flex gap-2">
      {s.status !== 'Approved' && <button className="btn btn-dark btn-sm" onClick={() => review('approved')}>Approve</button>}
      {s.status !== 'Rejected' && <button className="btn btn-danger btn-sm" onClick={() => setAsking(true)}>Reject</button>}
      {asking && (
        <Modal title={`Reject ${s.shopName}`} onClose={() => setAsking(false)}>
          <form onSubmit={reject} className="space-y-3">
            <label className="block text-sm font-medium">Reason shown to the seller
              <textarea className="input mt-1" rows="3" value={note} onChange={(e) => { setNote(e.target.value); setError('') }} /></label>
            {error && <p className="text-xs text-red-700">{error}</p>}
            <button className="btn btn-danger">Reject application</button>
          </form>
        </Modal>
      )}
    </span>
  )
}

export function Applications() {
  const { catalog } = useStore()
  const [tab, setTab] = useState('Pending')
  const [view, setView] = useState(null)
  const list = catalog.sellers.filter((s) => tab === 'All' || s.status === tab)
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">{['Pending', 'Approved', 'Rejected', 'All'].map((t) => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className="btn btn-light btn-sm aria-pressed:bg-ink aria-pressed:text-white">{t}</button>)}</div>
      <Table empty={`No ${tab === 'All' ? '' : tab.toLowerCase() + ' '}applications`} head={['Shop', 'Owner', 'PAN', 'Applied', 'Status', '']} rows={list.map((s) => ({
        key: s.id, cells: [s.shopName, s.owner?.name, s.pan, s.date, <Badge>{s.status}</Badge>,
          <span className="flex gap-2"><button className="btn btn-light btn-sm" onClick={() => setView(s)}>Review</button><Decision s={s} /></span>],
      }))} />
      {view && <Modal title={view.shopName} onClose={() => setView(null)}><SellerDetails s={catalog.sellers.find((s) => s.id === view.id)} /></Modal>}
    </>
  )
}

const AccountBadge = ({ account }) => <Badge>{!account ? 'No login' : account.status === 'active' ? 'Active' : 'Suspended'}</Badge>
const AccountButton = ({ account, toggle }) => account && <button className="btn btn-light btn-sm" onClick={() => toggle(account)}>{account.status === 'active' ? 'Suspend' : 'Reactivate'}</button>

function AccountsNote({ status, message, accounts, total }) {
  if (status === 'loading') return <p className="mb-4 text-sm">Loading accounts…</p>
  if (status === 'failed') return <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">Accounts could not be loaded. {message}</p>
  return total > accounts.length && <p className="mb-4 text-sm">Showing the newest {accounts.length} of {total} accounts.</p>
}

// Leave it empty to follow the rate in the settings.
function CommissionRate({ s }) {
  const { send } = useCatalogActions()
  const form = useForm({ rate: s.commissionRate ?? '' }, { rate: (v) => (v === '' || (Number(v) >= 0 && Number(v) <= 50) ? '' : 'Enter a percent from 0 to 50.') })
  const save = ({ rate }) => send(() => api.put(`/admin/sellers/${s.id}/commission`, { rate: rate === '' ? null : Number(rate) }), 'Commission saved for new orders.', form)
  return (
    <form noValidate onSubmit={form.submit(save)} className="mt-4 flex items-end gap-2 border-t border-ink/10 pt-4">
      <Field form={form} name="rate" label="Commission for this shop (%), empty for the normal rate" type="number" step="0.5" className="flex-1" /><Submit form={form}>Save</Submit>
    </form>
  )
}

export function Sellers() {
  const { catalog } = useStore()
  const shops = useApi('/admin/stats').data?.shops
  const list = useAccounts('seller')
  const [view, setView] = useState(null)
  return (
    <>
      <AccountsNote {...list} />
      <Table empty="No sellers" head={['Shop', 'Owner', 'Status', 'Products', 'Sales', 'Account', '']} rows={catalog.sellers.map((s) => {
        const { owner } = s
        const account = list.accounts.find((a) => a.id === owner?.id)
        return { key: s.id, cells: [s.shopName, owner?.name, <Badge>{s.status}</Badge>, catalog.products.filter((p) => p.sellerId === s.id).length,
          shops && money((shops.find((x) => x.id === s.id)?.sales || 0) / 100), list.status === 'ready' && <AccountBadge account={account} />,
          <span className="flex gap-2"><button className="btn btn-light btn-sm" onClick={() => setView(s)}>View</button><AccountButton account={account} toggle={list.toggle} /></span>] }
      })} />
      {view && <Modal title={view.shopName} onClose={() => setView(null)}><SellerDetails s={view} /><CommissionRate s={catalog.sellers.find((s) => s.id === view.id) || view} /></Modal>}
    </>
  )
}

export function Customers() {
  const list = useAccounts('customer')
  const [q, setQ] = useState('')
  const found = list.accounts.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <input className="input mb-4 max-w-sm" type="search" placeholder="Search customers" aria-label="Search customers" value={q} onChange={(e) => setQ(e.target.value)} />
      <AccountsNote {...list} />
      {list.status === 'ready' && <Table empty="No customers found" head={['Name', 'Email', 'Mobile', 'Orders', 'Spent', 'Account', '']} rows={found.map((u) => ({
        key: u.id, cells: [u.name, u.email, u.phone, u.orders, money(u.spent / 100), <AccountBadge account={u} />, <AccountButton account={u} toggle={list.toggle} />],
      }))} />}
    </>
  )
}

export function Products() {
  const { catalog, confirm } = useStore()
  const { send, removeProduct } = useCatalogActions()
  const [edit, setEdit] = useState(null)
  const [q, setQ] = useState('')
  const list = catalog.products.filter((p) => `${p.name} ${p.sku} ${p.brand}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <input className="input mb-4 max-w-sm" type="search" placeholder="Search products" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
      <Table empty="No products found" head={['Product', 'Shop', 'Price', 'Stock', 'Listing', '']} rows={list.map((p) => ({
        key: p.id, cells: [<div className="flex items-center gap-3"><div className="w-12 shrink-0 rounded-lg bg-mist p-1"><ProductImage product={p} /></div><span className="min-w-40">{p.name}</span></div>, shopOf(catalog, p.sellerId)?.shopName, money(p.discountPrice || p.price), p.stock, <Badge>{p.active ? 'Visible' : 'Hidden'}</Badge>,
          <span className="flex flex-wrap gap-2">
            <button className="btn btn-light btn-sm" onClick={() => setEdit(p)}>Edit</button>
            <button className="btn btn-light btn-sm" onClick={() => send(() => api.put(`/admin/products/${p.id}/hidden`, { hidden: p.active }), p.active ? 'Product hidden.' : 'Product visible.')}>{p.active ? 'Hide' : 'Show'}</button>
            <button className="btn btn-danger btn-sm" onClick={() => confirm(`Delete ${p.name}?`, () => removeProduct(p.id))}>Delete</button></span>],
      }))} />
      {edit && <Modal title={`Edit ${edit.name}`} onClose={() => setEdit(null)} wide><ProductForm product={edit} onDone={() => setEdit(null)} /></Modal>}
    </>
  )
}

export function Categories() {
  const { catalog, toast, confirm } = useStore()
  const { send } = useCatalogActions()
  const [name, setName] = useState('')
  const [subs, setSubs] = useState({})
  const add = async (e) => {
    e.preventDefault()
    if (!name.trim()) return toast('Enter a category name.', true)
    if (await send(() => api.post('/admin/categories', { name }), 'Category added.')) setName('')
  }
  const addSub = async (c) => {
    const sub = (subs[c.id] || '').trim()
    if (!sub) return toast('Enter a subcategory name.', true)
    if (await send(() => api.post('/admin/categories', { name: sub, parent: c.id }), 'Subcategory added.')) setSubs({ ...subs, [c.id]: '' })
  }
  const remove = (id, message) => send(() => api.delete(`/admin/categories/${id}`), message)
  return (
    <div className="space-y-4">
      <form onSubmit={add} className="flex max-w-md gap-2"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="New category name" aria-label="New category name" /><button className="btn btn-dark">Add category</button></form>
      {catalog.categories.map((c) => (
        <article key={c.id} className="card">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">{c.name}</h2>
            <button className="btn btn-danger btn-sm" onClick={() => confirm(`Delete the category ${c.name}?`, () => remove(c.id, 'Category deleted.'))}>Delete</button></div>
          <div className="mt-3 flex flex-wrap gap-2">{c.subs.map((s) => (
            <span key={s} className="flex items-center gap-1 rounded-full bg-beige px-3 py-1 text-sm">{s}
              <button aria-label={`Remove ${s}`} onClick={() => confirm(`Remove ${s} from ${c.name}?`, () => remove(c.subIds[s], 'Subcategory removed.'))}>×</button></span>))}</div>
          <form onSubmit={(e) => { e.preventDefault(); addSub(c) }} className="mt-3 flex max-w-sm gap-2"><input className="input" placeholder="New subcategory" aria-label={`New subcategory for ${c.name}`} value={subs[c.id] || ''} onChange={(e) => setSubs({ ...subs, [c.id]: e.target.value })} /><button className="btn btn-light">Add</button></form>
        </article>
      ))}
    </div>
  )
}

export function Reviews() {
  const { attempt, confirm } = useStore()
  const list = usePaged('/admin/reviews')
  const [busy, setBusy] = useState(false)
  const change = async (request, message) => { setBusy(true); await attempt(request, message); setBusy(false); list.reload() }
  if (!list.data) return <Waiting on={list} title="Reviews could not be loaded" />
  const wait = busy || list.reloading
  return (
    <>
      <Table empty="No reviews" head={['Product', 'Reviewer', 'Rating', 'Review', 'Shown', '']} rows={list.data.map((r) => ({
        key: r.id, cells: [r.product, r.name, '★'.repeat(r.rating), r.text, <Badge>{r.hidden ? 'Hidden' : 'Visible'}</Badge>,
          <span className="flex gap-2"><button className="btn btn-light btn-sm" disabled={wait} onClick={() => change(() => api.put(`/admin/reviews/${r.id}/hidden`, { hidden: !r.hidden }), r.hidden ? 'Review shown.' : 'Review hidden.')}>{r.hidden ? 'Show' : 'Hide'}</button>
            <button className="btn btn-danger btn-sm" disabled={wait} onClick={() => confirm('Delete this review?', () => change(() => api.delete(`/admin/reviews/${r.id}`), 'Review deleted.'))}>Delete</button></span>],
      }))} />
      {list.pager}
    </>
  )
}

export const CouponsPage = () => <Coupons base="/admin" />
