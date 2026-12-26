import { useState } from 'react'
import { api } from '../api/client.js'
import { exactMoney } from '../lib/utils.js'
import { useStore } from '../store/store.jsx'
import PictureField from './PictureField.jsx'
import ProofImage from './ProofImage.jsx'
import { Badge, Field, Submit, useForm } from './ui.jsx'

export const qrUrl = (id) => `/api/v1/shops/qr/${id}`

// Paying one shop's own QR, then sending the transaction ID. phone: for guests. onChange gets the new order.
export default function QrPay({ order, part, phone, onChange }) {
  const { qr } = part
  const { user, attempt } = useStore()
  const form = useForm({ transactionId: '', image: '' }, { transactionId: 'required' })
  const customer = user?.role === 'customer'
  const send = async ({ transactionId, image }) => {
    const body = { transactionId, ...(image && { image }) }
    const done = await attempt(() => (customer ? api.post(`/orders/${order.id}/parts/${part.id}/proof`, body) : api.post('/orders/guest/proof', { ...body, number: order.id, phone, part: part.id })),
      `Sent. ${part.shop} will check your payment.`, form)
    if (done) onChange?.(done.data)
  }
  const sent = qr.transactionId && <p>Transaction ID: <b>{qr.transactionId}</b></p>
  if (!qr.canSubmit) return (
    <div className="mb-3 rounded-xl bg-beige p-4 text-sm">
      <p>{exactMoney(qr.amount)} to {part.shop}'s QR · <Badge>{part.payment}</Badge></p>
      {qr.status === 'submitted' && <p className="mt-1">{part.shop} is checking your payment. We will tell you when it is confirmed.</p>}
      {sent}{qr.proof && <ProofImage id={qr.proof} />}
    </div>
  )
  return (
    <div className="mb-3 rounded-xl bg-beige p-4 text-sm">
      {qr.status === 'rejected' && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-2 text-red-800">{part.shop} could not find your payment. Reason: {qr.note} Check the transaction ID and send the correct one.</p>}
      {!qr.image ? <p>{part.shop} has removed its QR code. Do not pay. Cancel these items, or contact the shop.</p> : <>
        <p>Pay <b className="text-lg">{exactMoney(qr.amount)}</b> to <b>{qr.accountName}</b> ({part.shop}), then send the transaction ID before {qr.sendBefore}.</p>
        <img src={qrUrl(qr.image)} alt={`Payment QR of ${part.shop}`} className="my-3 w-64 max-w-full rounded-lg border border-ink/10 bg-white" />
        <p className="mb-3">Pay the exact amount, and check the account name in your payment app first. The money goes straight to the shop.</p>
      </>}
      <form noValidate onSubmit={form.submit(send)} className="space-y-3">
        <Field form={form} name="transactionId" id={`txn-${part.id}`} label="Transaction ID" autoComplete="off" maxLength={80} />
        <PictureField label="Payment screenshot (optional)" value={form.values.image} error={form.errors.image} onChange={(v) => form.set('image', v)} />
        <Submit form={form}>I have paid</Submit>
      </form>
    </div>
  )
}
