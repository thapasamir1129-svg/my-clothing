import { useState } from 'react'
import { api } from '../../api/client.js'
import AskModal from '../../components/AskModal.jsx'
import ProofImage from '../../components/ProofImage.jsx'
import Waiting from '../../components/Waiting.jsx'
import { Badge, Modal, Table } from '../../components/ui.jsx'
import { day, label, METHODS, toAdminOrder } from '../../features/orders/orders.js'
import { useApi, useSettled } from '../../lib/useApi.js'
import { usePaged } from '../../lib/usePaged.jsx'
import { exactMoney, money, niceDate } from '../../lib/utils.js'
import { useStore } from '../../store/store.jsx'

const rupees = (paisa) => money(paisa / 100)
const STATUSES = ['pending', 'accepted', 'processing', 'partly_shipped', 'shipped', 'partly_delivered', 'delivered', 'cancelled', 'returned']

function OrderView({ order, onCancel }) {
  const a = order.address
  const box = 'rounded-xl bg-mist p-3'
  return (
    <div className="space-y-4 text-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={box}><b>Customer</b>{order.guest && ' (guest)'}<br />{a.name}<br />{a.phone}<br /><span className="break-words">{a.email}</span><br />{a.line}, {a.city}, {a.district}</div>
        <div className={box}><b>Payment</b><br />{order.payment.method}<br /><Badge>{order.payment.status}</Badge>{order.payment.ref && <><br />Reference: {order.payment.ref}</>}</div>
      </div>
      {order.parts.map((p) => (
        <section key={p.id} className="rounded-2xl border border-ink/10 p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2"><h3 className="mr-auto text-lg">{p.shop}</h3><Badge>{p.status}</Badge>{p.canCancel && <button className="btn btn-danger btn-sm" onClick={() => onCancel(p)}>Cancel this part</button>}</div>
          <Table head={['Item', 'Options', 'Qty', 'Price']} rows={p.items.map((i) => ({ key: i.sku + i.size + i.color, cells: [i.name, `${i.color}, ${i.size}`, i.qty, money(i.price * i.qty)] }))} />
          <p className="mt-2">Total {money(p.total)}{p.discount > 0 && ` after ${money(p.discount)} discount`} · Commission {money(p.commission)}</p>
          {p.qr && <div className="my-2 rounded-lg bg-beige p-3"><p>{exactMoney(p.qr.amount)} to the shop's QR · <Badge>{p.payment}</Badge></p><p>{p.qr.transactionId ? <>Transaction ID: <b>{p.qr.transactionId}</b></> : 'No transaction ID sent yet.'}</p>{p.qr.note && <p>Rejected by the shop: {p.qr.note}</p>}{p.qr.proof && <ProofImage id={p.qr.proof} />}</div>}
          <p className="text-ink/60">{p.history.map((h) => `${h.status} (${niceDate(h.date)})`).join(' → ')}</p>
          {p.cancelReason && <p className="mt-2 rounded-lg bg-red-50 p-2 text-red-800">Reason: {p.cancelReason}</p>}
        </section>
      ))}
      <p className="text-right">Subtotal {money(order.subtotal)} · Discount {money(order.discount)} · Delivery {money(order.delivery)} · <b>Total {money(order.total)}</b></p>
    </div>
  )
}

export function Orders() {
  const { attempt } = useStore()
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [view, setView] = useState(null)
  const [cancelling, setCancelling] = useState(null)
  const found = usePaged('/admin/orders', { status: status || undefined, q: useSettled(q.trim()) || undefined })
  const cancel = async (reason) => {
    const done = await attempt(() => api.put(`/admin/orders/${view.id}/parts/${cancelling.id}/cancelled`, { reason }), `${cancelling.shop}'s part of ${view.id} is cancelled.`)
    if (done) setView(toAdminOrder(done.data))
    found.reload()
    return !!done
  }
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-xs" type="search" maxLength={100} placeholder="Order, name, mobile or email" aria-label="Search orders" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input !w-auto" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
      </div>
      {!found.data ? <Waiting on={found} title="Orders could not be loaded" /> : (
        <div className={found.loading ? 'opacity-60' : ''}>
          <Table empty="No orders found" head={['Order', 'Date', 'Customer', 'Shops', 'Total', 'Payment', 'Status', '']} rows={found.data.map(toAdminOrder).map((o) => ({
            key: o.id, cells: [o.id, niceDate(o.date), o.address.name, o.parts.map((p) => p.shop).join(', '), money(o.total), <Badge>{o.payment.status}</Badge>, <Badge>{o.status}</Badge>, <button className="btn btn-light btn-sm" onClick={() => setView(o)}>View</button>],
          }))} />
          {found.pager}
        </div>
      )}
      {view && <Modal title={`Order ${view.id}`} onClose={() => setView(null)} wide><OrderView order={view} onCancel={setCancelling} /></Modal>}
      {cancelling && <AskModal title={`Cancel ${cancelling.shop}'s part?`} text="The items go back into stock. If it was paid online, it is added to the refunds." label="Reason shown to the shop and the customer" button="Cancel this part" danger onSend={cancel} onClose={() => setCancelling(null)} />}
    </>
  )
}

export function Payments() {
  const { attempt } = useStore()
  const orders = usePaged('/admin/orders')
  const payouts = usePaged('/admin/payouts')
  const [asking, setAsking] = useState(null) // { payout, paid }
  const settle = async (text) => {
    const { payout, paid } = asking
    const done = await attempt(() => api.put(`/admin/payouts/${payout.id}/status`, paid ? { status: 'paid', reference: text } : { status: 'rejected', note: text }), paid ? 'Payout marked paid.' : 'Payout rejected.')
    payouts.reload()
    return !!done
  }
  const sendTo = ({ bankName, holder, accountLast4, esewa, khalti }) => (
    <span className="block min-w-44">{accountLast4 && <>{bankName}, {holder}, ending {accountLast4}<br /></>}{esewa && <>eSewa {esewa}<br /></>}{khalti && <>Khalti {khalti}</>}</span>
  )
  return (
    <div className="space-y-8">
      <section><h2 className="mb-2 text-xl">Seller payouts</h2>
        <p className="mb-3 text-sm text-ink/70">Send the money yourself first, then mark the payout paid with the transfer reference.</p>
        {!payouts.data ? <Waiting on={payouts} title="Payouts could not be loaded" /> : <><Table empty="No payout requests" head={['Date', 'Shop', 'Amount', 'Send to', 'Status', '']} rows={payouts.data.map((p) => ({
          key: p.id, cells: [niceDate(day(p.createdAt)), p.shop, rupees(p.amount), sendTo(p.bank), <Badge>{label(p.status)}</Badge>,
            p.status === 'requested' ? <span className="flex gap-2"><button className="btn btn-dark btn-sm" onClick={() => setAsking({ payout: p, paid: true })}>Mark paid</button><button className="btn btn-danger btn-sm" onClick={() => setAsking({ payout: p, paid: false })}>Reject</button></span> : p.reference || p.note],
        }))} />{payouts.pager}</>}</section>
      <section><h2 className="mb-2 text-xl">Order payments</h2>
        {!orders.data ? <Waiting on={orders} title="Payments could not be loaded" /> : <><Table empty="No payments" head={['Order', 'Date', 'Method', 'Reference', 'Amount', 'Status']} rows={orders.data.map(toAdminOrder).map((o) => ({
          key: o.id, cells: [o.id, niceDate(o.date), o.payment.method, o.payment.ref || '—', money(o.total), <Badge>{o.payment.status}</Badge>],
        }))} />{orders.pager}</>}</section>
      {asking && (asking.paid
        ? <AskModal title={`Payout of ${rupees(asking.payout.amount)}`} text={`This records that you sent the money to ${asking.payout.shop}. It does not send anything.`} label="Transfer reference" button="Mark paid" onSend={settle} onClose={() => setAsking(null)} />
        : <AskModal title={`Reject ${asking.payout.shop}'s payout?`} text="The amount goes back into the shop's balance." label="Reason shown to the seller" button="Reject payout" danger onSend={settle} onClose={() => setAsking(null)} />)}
    </div>
  )
}

export function Refunds() {
  const { attempt } = useStore()
  const refunds = usePaged('/admin/refunds')
  const extra = useApi('/admin/payments/attention')
  const [asking, setAsking] = useState(null)
  const record = async (reference) => {
    const done = await attempt(() => api.put(`/admin/${asking.extra ? 'payments' : 'refunds'}/${asking.id}/refunded`, { reference }), 'Refund recorded.')
    refunds.reload()
    extra.reload()
    return !!done
  }
  return (
    <div className="space-y-8">
      <section><h2 className="mb-2 text-xl">Refunds for cancelled orders</h2>
        <p className="mb-3 text-sm text-ink/70">Orders that were paid online and then rejected or cancelled. Send the money back yourself, then record the reference. For payments to a shop's QR, the shop sends the money back: ask it for the reference.</p>
        {!refunds.data ? <Waiting on={refunds} title="Refunds could not be loaded" /> : <><Table empty="No refunds" head={['Order', 'Customer', 'Shop', 'Reason', 'Amount', 'Paid with', 'Status', '']} rows={refunds.data.map((r) => ({
          key: r.id, cells: [r.number, <>{r.customer}<br />{r.phone}</>, r.shop, r.reason, rupees(r.amount), <>{METHODS[r.method]}<br />{r.paymentRef}{r.sentBy === 'shop' && <><br /><b>The shop sends it back</b></>}{!r.confirmed && <><br /><span className="text-red-700">The shop never confirmed this payment</span></>}</>, <Badge>{label(r.status)}</Badge>,
            r.status === 'refund_due' ? <button className="btn btn-dark btn-sm" onClick={() => setAsking(r)}>Record refund</button> : r.reference],
        }))} />{refunds.pager}</>}</section>
      {extra.data?.length > 0 && <section><h2 className="mb-2 text-xl">Payments to send back</h2>
        <p className="mb-3 text-sm text-ink/70">An order that was paid twice, or a payment of the wrong amount.</p>
        <Table head={['Order', 'Problem', 'Amount', 'Paid with', 'Status', '']} rows={extra.data.map((r) => ({
          key: r.id, cells: [r.number, r.reason === 'duplicate' ? 'Paid twice' : 'Wrong amount', rupees(r.amount), <>{METHODS[r.method]}<br />{r.paymentRef}</>, <Badge>{label(r.status)}</Badge>,
            r.status === 'refund_due' ? <button className="btn btn-dark btn-sm" onClick={() => setAsking({ ...r, customer: `the payer of ${r.number}`, extra: true })}>Record refund</button> : r.reference],
        }))} /></section>}
      <Returns />
      {asking && <AskModal title={`Refund ${rupees(asking.amount)}`} text={`This records that ${asking.sentBy === 'shop' ? asking.shop : 'you'} returned the money to ${asking.customer}. It does not send anything.`} label="Refund reference" button="Record refund" onSend={record} onClose={() => setAsking(null)} />}
    </div>
  )
}

function Returns() {
  const { attempt, confirm } = useStore()
  const list = usePaged('/admin/returns')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(null) // { request, status: 'rejected' or 'completed' }
  const settle = async (request, body) => {
    setBusy(true)
    const done = await attempt(() => api.put(`/admin/returns/${request.id}/status`, body), `Request ${body.status}.`)
    setBusy(false)
    list.reload()
    return !!done
  }
  const buttons = (r) => {
    const button = (text, style, onClick) => <button className={`btn btn-sm ${style}`} disabled={busy || list.reloading} onClick={onClick}>{text}</button>
    if (!['requested', 'approved'].includes(r.status)) return r.reference || r.note
    return (
      <span className="flex gap-2">
        {r.status === 'requested' ? button('Approve', 'btn-dark', () => settle(r, { status: 'approved' }))
          : r.type === 'return' ? button('Record refund', 'btn-dark', () => setAsking({ request: r, status: 'completed' }))
            : button('Mark exchanged', 'btn-dark', () => confirm(`Has the customer received the new item for ${r.number}?`, () => settle(r, { status: 'completed' })))}
        {button('Reject', 'btn-danger', () => setAsking({ request: r, status: 'rejected' }))}
      </span>
    )
  }
  return (
    <section><h2 className="mb-2 text-xl">Return requests</h2>
      <p className="mb-3 text-sm text-ink/70">Approve a request so the customer sends the item back. Once it has arrived, return the money yourself and record the reference. The shop is not paid for returned items, and it adds usable stock back itself.</p>
      {!list.data ? <Waiting on={list} title="Return requests could not be loaded" /> : <><Table empty="No return or exchange requests" head={['Order', 'Customer', 'Shop', 'Type', 'Reason', 'Amount', 'Status', '']} rows={list.data.map((r) => ({
        key: r.id, cells: [r.number, <>{r.customer}<br />{r.phone}</>, r.shop, label(r.type), <>{r.reason}{r.sentBy === 'shop' && r.type === 'return' && <><br /><b>Paid by QR: the shop sends the money back</b></>}</>, rupees(r.amount), <Badge>{label(r.status)}</Badge>, buttons(r)],
      }))} />{list.pager}</>}
      {asking && (asking.status === 'completed'
        ? <AskModal title={`Refund ${rupees(asking.request.amount)}`} text={`This records that ${asking.request.sentBy === 'shop' ? asking.request.shop : 'you'} returned the money to ${asking.request.customer}. It does not send anything.`} label="Refund reference" button="Record refund" onSend={(reference) => settle(asking.request, { status: 'completed', reference })} onClose={() => setAsking(null)} />
        : <AskModal title={`Reject the request for ${asking.request.number}?`} label="Reason shown to the customer" button="Reject request" danger onSend={(note) => settle(asking.request, { status: 'rejected', note })} onClose={() => setAsking(null)} />)}
    </section>
  )
}
