import { useState } from 'react'
import { api } from '../../api/client.js'
import Waiting from '../../components/Waiting.jsx'
import { Badge, Field, Pager, Submit, Table, useForm } from '../../components/ui.jsx'
import { useCatalogActions } from '../../features/catalog/useCatalogActions.js'
import { day, label } from '../../features/orders/orders.js'
import { useApi } from '../../lib/useApi.js'
import { niceDate } from '../../lib/utils.js'
import { useStore } from '../../store/store.jsx'

export function Banners() {
  const { confirm } = useStore()
  const { send } = useCatalogActions() // also refreshes the banners on the home page
  const banners = useApi('/admin/banners')
  const blank = { title: '', text: '', link: '/shop' }
  const form = useForm(blank, { title: 'required', text: 'required', link: (v) => (/^\/(?![/\\])/.test(v || '') ? '' : 'Start the link with / (for example /shop).') })
  const change = async (work, message, f) => { const done = await send(work, message, f); banners.reload(); return done }
  if (!banners.data) return <Waiting on={banners} title="Banners could not be loaded" />
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
      <Table empty="No banners. The home page will show a default one." head={['Title', 'Text', 'Link', 'Status', '']} rows={banners.data.map((b) => ({
        key: b.id, cells: [b.title, b.text, b.link, <Badge>{b.active ? 'Active' : 'Hidden'}</Badge>,
          <span className="flex gap-2"><button className="btn btn-light btn-sm" onClick={() => change(() => api.patch(`/admin/banners/${b.id}`, { active: !b.active }), b.active ? 'Banner turned off.' : 'Banner turned on.')}>{b.active ? 'Turn off' : 'Turn on'}</button>
            <button className="btn btn-danger btn-sm" onClick={() => confirm(`Delete the banner ${b.title}?`, () => change(() => api.delete(`/admin/banners/${b.id}`), 'Banner deleted.'))}>Delete</button></span>],
      }))} />
      <form noValidate onSubmit={form.submit(async (v) => { if (await change(() => api.post('/admin/banners', v), 'Banner added.', form)) form.setValues(blank) })} className="card space-y-3">
        <h2 className="text-xl">New banner</h2><Field form={form} name="title" label="Title" /><Field form={form} name="text" label="Text" rows={2} /><Field form={form} name="link" label="Button link" />
        <Submit form={form}>Add banner</Submit>
      </form>
    </div>
  )
}

function Ticket({ t, onDone }) {
  const { attempt, toast } = useStore()
  const [reply, setReply] = useState(t.reply)
  const [busy, setBusy] = useState(false)
  const text = reply.trim()
  const save = async (status) => {
    setBusy(true)
    const done = await attempt(() => api.put(`/admin/complaints/${t.id}`, { ...(text && { reply: text }), ...(status && { status }) }))
    setBusy(false)
    if (done) toast(done.data.emailed === false ? 'Saved, but the email could not be sent.' : done.data.emailed ? 'Reply sent.' : 'Saved.', done.data.emailed === false)
    onDone()
  }
  return (
    <article className="card text-sm">
      <p><b>{t.subject}</b> <Badge>{label(t.status)}</Badge> <span className="text-ink/60">from {t.from} ({label(t.role)}, {t.email}) on {niceDate(day(t.createdAt))}</span></p>
      <p className="mt-1 break-words whitespace-pre-line">{t.text}</p>
      <textarea className="input mt-3" rows="2" maxLength={2000} aria-label={`Reply to ${t.subject}`} placeholder="Write a reply. It is also sent by email." value={reply} onChange={(e) => setReply(e.target.value)} />
      <div className="mt-2 flex flex-wrap gap-2"><button className="btn btn-light btn-sm" onClick={() => save()} disabled={busy || !text || text === t.reply}>Send reply</button>
        {t.status === 'open' ? <button className="btn btn-dark btn-sm" disabled={busy} onClick={() => save('resolved')}>{text && text !== t.reply ? 'Send and resolve' : 'Resolve'}</button> : <button className="btn btn-light btn-sm" disabled={busy} onClick={() => save('open')}>Reopen</button>}</div>
    </article>
  )
}

export function Complaints() {
  const [at, setAt] = useState({ status: 'open', page: 1 })
  const found = useApi('/admin/complaints', at)
  return (
    <>
      <div className="mb-4 flex gap-2">{['open', 'resolved', 'all'].map((s) => <button key={s} onClick={() => setAt({ status: s, page: 1 })} aria-pressed={at.status === s} className="btn btn-light btn-sm aria-pressed:bg-ink aria-pressed:text-white">{label(s)}</button>)}</div>
      {!found.data ? <Waiting on={found} title="Messages could not be loaded" /> : !found.data.length ? <Table rows={[]} empty="No messages here" /> : <div className="space-y-3">{found.data.map((t) => <Ticket key={t.id} t={t} onDone={found.reload} />)}</div>}
      <Pager page={at.page} totalPages={found.totalPages} onPage={(page) => setAt({ ...at, page })} />
    </>
  )
}

function SettingsForm({ saved }) {
  const { send } = useCatalogActions() // also refreshes the shop's announcement and delivery fees
  const form = useForm({ announcement: saved.announcement, supportEmail: saved.supportEmail, commissionRate: saved.commissionRate, feeValley: saved.feeValley / 100, feeOutside: saved.feeOutside / 100, freeFrom: saved.freeFrom / 100 }, {
    feeValley: 'whole', feeOutside: 'whole', freeFrom: 'whole', supportEmail: 'email',
    commissionRate: (v) => (v !== '' && Number(v) >= 0 && Number(v) <= 50 ? '' : 'Enter a percent from 0 to 50.'),
  })
  const save = (v) => send(() => api.put('/admin/settings', { announcement: v.announcement, supportEmail: v.supportEmail, commissionRate: Number(v.commissionRate), feeValley: v.feeValley * 100, feeOutside: v.feeOutside * 100, freeFrom: v.freeFrom * 100 }), 'Settings saved.', form)
  return (
    <form noValidate onSubmit={form.submit(save)} className="card grid gap-3 sm:grid-cols-2">
      <Field form={form} name="announcement" label="Announcement bar (leave empty to hide)" className="sm:col-span-2" />
      <Field form={form} name="feeValley" label="Delivery fee, Kathmandu Valley (Rs.)" type="number" /><Field form={form} name="feeOutside" label="Delivery fee, outside valley (Rs.)" type="number" />
      <Field form={form} name="freeFrom" label="Free delivery from (Rs., 0 for never)" type="number" /><Field form={form} name="commissionRate" label="Marketplace commission (%)" type="number" step="0.5" />
      <Field form={form} name="supportEmail" label="Support email" type="email" className="sm:col-span-2" />
      <p className="text-xs text-ink/60 sm:col-span-2">A new commission rate applies to new orders. To give one shop its own rate, open it under Manage sellers.</p>
      <div className="sm:col-span-2"><Submit form={form}>Save settings</Submit></div>
    </form>
  )
}

export function Settings() {
  const { reset, confirm } = useStore()
  const settings = useApi('/admin/settings')
  if (!settings.data) return <Waiting on={settings} title="The settings could not be loaded" />
  return (
    <div className="max-w-xl space-y-6">
      <SettingsForm saved={settings.data} />
      <div className="card text-sm"><p>Newsletter subscribers: <b>{settings.data.subscribers}</b></p></div>
      <div className="card text-sm"><p>Customer orders, coupons, reviews and notifications are still samples kept in this browser.</p>
        <button className="btn btn-danger mt-4" onClick={() => confirm('Restore the sample data in this browser? Nothing on the server changes.', reset)}>Restore sample data</button></div>
    </div>
  )
}
