import { useState } from 'react'
import { goAndPay } from '../features/orders/pay.js'
import { METHODS } from '../features/orders/orders.js'
import { useStore } from '../store/store.jsx'

// Shown on an order that is waiting for an online payment. phone: for guests.
export default function PayNow({ order, phone }) {
  const { catalog, user, attempt } = useStore()
  const [busy, setBusy] = useState(false)
  const proof = user?.role === 'customer' && !phone ? {} : { phone }
  const pay = async (method) => {
    setBusy(true)
    if (!(await attempt(() => goAndPay({ number: order.id, method, ...proof })))) setBusy(false)
  }
  return (
    <div className="mt-4 rounded-xl bg-beige p-4 text-sm">
      <p className="mb-3">Not paid yet. Pay before {order.payment.payBefore}, or the order is cancelled.</p>
      <div className="flex flex-wrap gap-2">
        {catalog.paymentMethods.filter((m) => !['cod', 'qr'].includes(m)).map((m) => <button key={m} type="button" className="btn btn-dark btn-sm" disabled={busy} onClick={() => pay(m)}>Pay with {METHODS[m]}</button>)}
      </div>
    </div>
  )
}
