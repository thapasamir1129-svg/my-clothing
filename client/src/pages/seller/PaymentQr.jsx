import { useState } from 'react'
import { api } from '../../api/client.js'
import AskModal from '../../components/AskModal.jsx'
import PictureField from '../../components/PictureField.jsx'
import ProofImage from '../../components/ProofImage.jsx'
import { qrUrl } from '../../components/QrPay.jsx'
import { Badge, Field, Submit, useForm } from '../../components/ui.jsx'
import { useCatalogActions } from '../../features/catalog/useCatalogActions.js'
import { exactMoney } from '../../lib/utils.js'
import { useStore } from '../../store/store.jsx'

export function PaymentQr() {
  const { shop } = useStore()
  return <QrForm key={shop.qr?.image || 'none'} qr={shop.qr} /> // a new form after every change of the picture
}

function QrForm({ qr }) {
  const { confirm } = useStore()
  const { send } = useCatalogActions()
  const form = useForm({ accountName: qr?.accountName || '', image: '' }, { accountName: 'required', image: (v) => (v || qr ? '' : 'Choose a picture of your QR code.') })
  const save = ({ accountName, image }) => send(() => api.put('/seller/qr', { accountName, ...(image && { image }) }), 'Payment QR saved.', form)
  return (
    <div className="max-w-xl space-y-4">
      <p className="text-sm text-ink/70">Buyers can pay you directly with this QR. You check each payment yourself and confirm it before the order goes on. The commission and the delivery fee are taken off your next payout.</p>
      {qr ? (
        <div className="card text-sm">
          <p className="mb-2">Buyers see this QR for <b>{qr.accountName}</b>.</p>
          <img src={qrUrl(qr.image)} alt="Your payment QR" className="w-64 max-w-full rounded-lg border border-ink/10" />
          <button className="btn btn-danger btn-sm mt-3" onClick={() => confirm('Remove your payment QR? New orders can then not be paid this way.', () => send(() => api.delete('/seller/qr'), 'Payment QR removed.'))}>Remove QR</button>
        </div>
      ) : <p className="rounded-xl bg-mist p-3 text-sm">You have no payment QR yet, so buyers cannot pay you this way.</p>}
      <form noValidate onSubmit={form.submit(save)} className="card space-y-3">
        <h2 className="text-xl">{qr ? 'Change your QR' : 'Add your QR'}</h2>
        <Field form={form} name="accountName" label="Account name, exactly as buyers see it when they scan" maxLength={80} />
        <PictureField label={qr ? 'New QR picture (leave empty to keep the current one)' : 'QR picture from eSewa, Khalti, Fonepay or your bank'} value={form.values.image} error={form.errors.image} onChange={(v) => form.set('image', v)} />
        <Submit form={form}>Save</Submit>
      </form>
    </div>
  )
}

// The seller compares the buyer's transaction ID with their own account, then answers.
export function CheckPayment({ order, from }) {
  const { attempt, confirm } = useStore()
  const [busy, setBusy] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const { qr } = order
  const answer = async (status, note) => {
    setBusy(true)
    const done = await attempt(() => api.put(`/seller/orders/${order.id}/payment`, { proof: qr.proof, status, note }), `Payment ${status}.`)
    setBusy(false)
    from.reload()
    return !!done
  }
  const wait = busy || from.reloading
  return (
    <section className="mb-4 rounded-xl bg-beige p-4 text-sm" aria-label="QR payment">
      <h3 className="mb-1 text-lg">Payment to your QR</h3>
      <p>{exactMoney(qr.amount)} · <Badge>{order.payment.status}</Badge></p>
      {!qr.transactionId ? <p>The buyer has not sent a transaction ID yet.</p> : <p>Transaction ID: <b>{qr.transactionId}</b></p>}
      {qr.hasImage && <ProofImage key={qr.proof} id={qr.proof} />}
      {qr.note && <p>You rejected it: {qr.note}</p>}
      {order.payment.status === 'Refund due' && <p className="mt-2">If you received this money, send it back to the buyer and give the reference to the marketplace.</p>}
      {(qr.canConfirm || qr.canReject) && <>
        <p className="mt-2">Look for this ID and the exact amount in your own eSewa, Khalti or bank account. A screenshot alone is not proof.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {qr.canConfirm && <button className="btn btn-dark btn-sm" disabled={wait} onClick={() => confirm(`Did ${exactMoney(qr.amount)} arrive in your account?`, () => answer('confirmed'))}>Confirm payment</button>}
          {qr.canReject && <button className="btn btn-danger btn-sm" disabled={wait} onClick={() => setRejecting(true)}>Reject payment</button>}
        </div>
      </>}
      {rejecting && <AskModal title="Reject this payment?" text="The buyer can then send another transaction ID." label="Reason shown to the buyer" button="Reject payment" danger onSend={(note) => answer('rejected', note)} onClose={() => setRejecting(false)} />}
    </section>
  )
}
