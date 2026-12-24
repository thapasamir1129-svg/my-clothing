import { useState } from 'react'
import { api } from '../../api/client.js'
import AskModal from '../../components/AskModal.jsx'
import Waiting from '../../components/Waiting.jsx'
import { Badge, Modal, Pager, Table } from '../../components/ui.jsx'
import { day, label, METHODS, toAdminOrder } from '../../features/orders/orders.js'
import { useApi, useSettled } from '../../lib/useApi.js'
import { money, niceDate } from '../../lib/utils.js'
import { useStore } from '../../store/store.jsx'
import * as act from '../../store/actions.js'

const rupees = (paisa) => money(paisa / 100)
const STATUSES = ['pending', 'accepted', 'processing', 'partly_shipped', 'shipped', 'partly_delivered', 'delivered', 'cancelled']

// One page of a list. Changing a filter goes back to page 1.
function usePaged(path, filters = {}) {
  const key = JSON.stringify(filters)
  const [at, setAt] = useState({ key, page: 1 })
  const page = at.key === key ? at.page : 1
  const found = useApi(path, { ...filters, page })
  return { ...found, pager: <Pager page={page} totalPages={found.totalPages} onPage={(n) => setAt({ key, page: n })} /> }
}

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
      {cancelling && <AskModal title={`Cancel ${cancelling.shop}'s part?`} text="The items go back into stock. If it was paid online, it is added to the refunds." label="Reason shown to the shop" button="Cancel this part" danger onSend={cancel} onClose={() => setCancelling(null)} />}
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
  const { db, run, attempt } = useStore()
  const refunds = usePaged('/admin/refunds')
  const [asking, setAsking] = useState(null)
  const record = async (reference) => {
    const done = await attempt(() => api.put(`/admin/refunds/${asking.id}/refunded`, { reference }), 'Refund recorded.')
    refunds.reload()
    return !!done
  }
  // TEMPORARY: return requests still come from the demo checkout. They move to the server in Phase 9.
  const set = (r, status) => run((d) => {
    const x = d.refunds.find((k) => k.id === r.id)
    x.status = status
    if (status === 'Refunded') { const o = d.orders.find((k) => k.id === x.orderId); if (o && o.payment.status === 'Paid') o.payment.status = 'Refunded' }
    act.notify(d, x.userId, `Your ${x.type.toLowerCase()} request for ${x.orderId} is ${status.toLowerCase()}.`)
  }, `Request ${status.toLowerCase()}.`)
  return (
    <div className="space-y-8">
      <section><h2 className="mb-2 text-xl">Refunds for cancelled orders</h2>
        <p className="mb-3 text-sm text-ink/70">Orders that were paid online and then rejected or cancelled. Send the money back yourself, then record the reference.</p>
        {!refunds.data ? <Waiting on={refunds} title="Refunds could not be loaded" /> : <><Table empty="No refunds" head={['Order', 'Customer', 'Shop', 'Reason', 'Amount', 'Paid with', 'Status', '']} rows={refunds.data.map((r) => ({
          key: r.id, cells: [r.number, <>{r.customer}<br />{r.phone}</>, r.shop, r.reason, rupees(r.amount), <>{METHODS[r.method]}<br />{r.paymentRef}</>, <Badge>{label(r.status)}</Badge>,
            r.status === 'refund_due' ? <button className="btn btn-dark btn-sm" onClick={() => setAsking(r)}>Record refund</button> : r.reference],
        }))} />{refunds.pager}</>}</section>
      <section><h2 className="mb-2 text-xl">Return requests</h2>
        <Table empty="No return, exchange or refund requests" head={['Order', 'Type', 'Reason', 'Amount', 'Date', 'Status', '']} rows={db.refunds.map((r) => ({
          key: r.id, cells: [r.orderId, r.type, r.reason, money(r.amount), r.date, <Badge>{r.status}</Badge>,
            <span className="flex gap-2">
              {r.status === 'Requested' && <><button className="btn btn-dark btn-sm" onClick={() => set(r, 'Approved')}>Approve</button><button className="btn btn-danger btn-sm" onClick={() => set(r, 'Rejected')}>Reject</button></>}
              {r.status === 'Approved' && <button className="btn btn-dark btn-sm" onClick={() => set(r, r.type === 'Exchange' ? 'Completed' : 'Refunded')}>{r.type === 'Exchange' ? 'Mark completed' : 'Mark refunded'}</button>}
            </span>],
        }))} /></section>
      {asking && <AskModal title={`Refund ${rupees(asking.amount)}`} text={`This records that you returned the money to ${asking.customer}. It does not send anything.`} label="Refund reference" button="Record refund" onSend={record} onClose={() => setAsking(null)} />}
    </div>
  )
}
