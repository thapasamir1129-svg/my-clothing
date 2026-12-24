import { api } from '../api/client.js'
import { label } from '../features/orders/orders.js'
import { useApi } from '../lib/useApi.js'
import { useStore } from '../store/store.jsx'
import Waiting from './Waiting.jsx'
import { Badge, Empty, Field, Submit, useForm } from './ui.jsx'

// Writes to the marketplace team, and shows the answers. Visitors also give a name and email, and get their answer by email.
// The form's rules depend on who is writing, so it waits until that is known.
export default function Messages({ title }) {
  const { user, accountReady } = useStore()
  return accountReady ? <MessageForm key={user?.id || 'visitor'} title={title} /> : <p className="p-10 text-center" role="status">Loading…</p>
}

function MessageForm({ title }) {
  const { user, attempt } = useStore()
  const mine = useApi(user ? '/complaints' : null)
  const form = useForm({ from: '', email: '', subject: '', text: '' }, { ...(!user && { from: 'required', email: 'email' }), subject: 'required', text: 'required' })
  const send = async ({ from, email, subject, text }) => {
    const sent = await attempt(() => (user ? api.post('/complaints', { subject, text }) : api.post('/contact', { from, email, subject, text })), 'Message sent.', form)
    if (!sent) return
    form.setValues({ from, email, subject: '', text: '' })
    if (user) mine.reload()
  }
  return (
    <div className={user ? 'grid items-start gap-6 lg:grid-cols-2' : 'mx-auto max-w-xl'}>
      <form noValidate onSubmit={form.submit(send)} className="card space-y-3">
        <h2 className="text-2xl">{title}</h2>
        {user ? <p className="text-sm text-ink/70">From {user.name} ({user.email})</p> : <><Field form={form} name="from" label="Name" /><Field form={form} name="email" label="Email" type="email" /></>}
        <Field form={form} name="subject" label="Subject" /><Field form={form} name="text" label="Message" rows={4} />
        <Submit form={form}>Send message</Submit>
      </form>
      {user && <div className="space-y-3">{!mine.data ? <Waiting on={mine} title="Your messages could not be loaded" /> : !mine.data.length ? <Empty title="No messages yet" /> : mine.data.map((t) => (
        <article key={t.id} className="card text-sm"><p><b>{t.subject}</b> <Badge>{label(t.status)}</Badge></p><p className="mt-1 break-words whitespace-pre-line">{t.text}</p>{t.reply && <p className="mt-2 rounded-lg bg-mist p-2 break-words whitespace-pre-line">Reply: {t.reply}</p>}</article>
      ))}</div>}
    </div>
  )
}
