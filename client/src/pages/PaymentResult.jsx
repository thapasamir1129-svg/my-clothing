import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client.js'
import OrderCard from '../components/OrderCard.jsx'
import { Empty } from '../components/ui.jsx'
import { toBuyerOrder } from '../features/orders/orders.js'
import { useStore } from '../store/store.jsx'

const TEXT = {
  paid: ['Payment received. Thank you.', 'The shops can start on your order now.'],
  late: ['Your payment arrived too late', 'The order was already cancelled. We will send your money back.'],
  pending: ['Your payment is still being checked', 'This can take a few minutes. Please do not pay again. We will email you when it is done.'],
  open: ['The payment was not completed', 'If you did pay, wait a minute and check again.'],
  failed: ['The payment was cancelled or did not work', 'No payment was received for this try.'],
}

// eSewa and Khalti send the browser back here. Anything they add to the address is ignored: the server asks them itself.
export default function PaymentResult() {
  const { key } = useParams()
  const { user } = useStore()
  const [state, setState] = useState({})
  const [tries, setTries] = useState(0)
  useEffect(() => {
    window.history.replaceState(window.history.state, '', window.location.pathname) // Khalti adds the payer's mobile number
    let current = true
    api.post(`/payments/${encodeURIComponent(key)}/check`).then(({ data }) => current && setState({ data }), (error) => current && setState({ error }))
    return () => { current = false }
  }, [key, tries])
  const again = () => { setState({}); setTries((n) => n + 1) }

  if (state.error) return <Empty title="The payment could not be checked" text={`${state.error.message} If you paid, your money is safe: we keep checking.`}><button className="btn btn-dark" onClick={again}>Check again</button></Empty>
  if (!state.data) return <p role="status" className="p-10 text-center">Checking your payment…</p>
  const order = toBuyerOrder(state.data.order)
  const result = state.data.result === 'paid' && order.status === 'Cancelled' ? 'late' : state.data.result
  const [title, text] = TEXT[result]
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="text-center" role="status">
        <h1 className="text-3xl">{title}</h1>
        <p className="mt-2 text-sm">{text}</p>
        {['pending', 'open'].includes(result) && <button className="btn btn-light mt-3" onClick={again}>Check again</button>}
      </div>
      <OrderCard order={order} hidePay />
      {order.payment.canPay && result !== 'pending' && <p className="text-center text-sm">You can try again until {order.payment.payBefore} from <Link className="link" to={user ? '/account/orders' : '/track'}>{user ? 'My orders' : 'Track an order'}</Link>.</p>}
      <div className="flex flex-wrap justify-center gap-2">
        <Link className="btn btn-dark" to={user ? '/account/orders' : '/track'}>Track my order</Link>
        <Link className="btn btn-light" to="/shop">Continue shopping</Link>
      </div>
    </div>
  )
}
