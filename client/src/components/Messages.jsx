import { useState } from 'react'
import { FiCheckCircle } from 'react-icons/fi'
import { api } from '../api/client.js'
import { between } from '../lib/utils.js'
import { label } from '../features/orders/orders.js'
import { useApi } from '../lib/useApi.js'
import { useStore } from '../store/store.jsx'
import Waiting from './Waiting.jsx'
import { Badge, Empty, Field, Submit, useForm } from './ui.jsx'

// Writes to the marketplace team, and shows the answers. Visitors also give a name and email, and get their answer by email.
// The form's rules depend on who is writing, so it waits until that is known.
// stacked: the answers go below the form instead of beside it.
export default function Messages({ title, stacked }) {
  const { user, accountReady } = useStore()
  return accountReady ? <MessageForm key={user?.id || 'visitor'} title={title} stacked={stacked} /> : <p className="p-10 text-center" role="status">Loading…</p>
}

function MessageForm({ title, stacked }) {
  const { user, attempt } = useStore()
  const [sent, setSent] = useState('')
  const mine = useApi(user ? '/complaints' : null)
  const form = useForm({ from: '', email: '', subject: '', text: '' }, { ...(!user && { from: between(1, 80), email: 'email' }), subject: between(3, 120), text: between(10, 2000) })
  const send = async (values) => {
    const { from, email, subject, text } = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]))
    setSent('')
    const done = await attempt(() => (user ? api.post('/complaints', { subject, text }) : api.post('/contact', { from, email, subject, text })), null, form)
    if (!done) return
    setSent(user ? 'Thank you. Your message was sent. The answer will appear on this page.' : `Thank you. Your message was sent. We will answer to ${email}.`)
    form.setValues({ from, email, subject: '', text: '' })
    if (user) mine.reload()
  }
  return (
    <div className={stacked ? 'space-y-6' : user ? 'grid items-start gap-6 lg:grid-cols-2' : 'mx-auto max-w-xl'}>
      <form noValidate onSubmit={form.submit(send)} className="card space-y-3">
        <h2 className="text-2xl">{title}</h2>
        <p className="text-sm text-ink/70">Fields marked * are required.</p>
        {user ? <p className="text-sm text-ink/70">From {user.name} ({user.email})</p> : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field form={form} name="from" label="Full name" required maxLength={80} autoComplete="name" placeholder="Your name" />
            <Field form={form} name="email" label="Email" type="email" required maxLength={200} autoComplete="email" placeholder="you@example.com" />
          </div>
        )}
        <Field form={form} name="subject" label="Subject" required maxLength={120} placeholder="What is it about?" />
        <Field form={form} name="text" label="Message" rows={6} required maxLength={2000} placeholder="Tell us what happened or what you need." />
        <Submit form={form}>{form.busy ? 'Sending…' : 'Send message'}</Submit>
        <div role="status">{sent && <p className="flex gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-900"><FiCheckCircle aria-hidden="true" className="mt-0.5 shrink-0" /><span className="min-w-0 break-words">{sent}</span></p>}</div>
      </form>
      {user && <div className="space-y-3">{!mine.data ? <Waiting on={mine} title="Your messages could not be loaded" /> : !mine.data.length ? <Empty title="No messages yet" /> : mine.data.map((t) => (
        <article key={t.id} className="card text-sm"><p><b>{t.subject}</b> <Badge>{label(t.status)}</Badge></p><p className="mt-1 break-words whitespace-pre-line">{t.text}</p>{t.reply && <p className="mt-2 rounded-lg bg-mist p-2 break-words whitespace-pre-line">Reply: {t.reply}</p>}</article>
      ))}</div>}
    </div>
  )
}
