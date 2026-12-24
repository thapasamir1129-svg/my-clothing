import { ORDER_FLOW, PAYOUT_DELAY_DAYS } from '../src/config/orders.js'
import { Commission } from '../src/models/Commission.js'
import { Order } from '../src/models/Order.js'
import { SubOrder } from '../src/models/SubOrder.js'
import { overallStatus, splitBySeller } from '../src/services/order.service.js'

const DAY = 24 * 60 * 60 * 1000

// Saves a finished-looking order, for the demo shop and for tests. Real orders are placed by the checkout in Phase 9.
// It does not take stock. statuses: one per shop, in the order the shops first appear in lines.
export async function saveSampleOrder({ number, customer, address, method = 'cod', paid = method !== 'cod', lines, discounts, statuses = [], at = new Date() }) {
  const parts = splitBySeller(lines, discounts)
  const sum = (key) => parts.reduce((total, p) => total + p[key], 0)
  const all = parts.map((_, i) => statuses[i] || 'pending')
  const status = overallStatus(all), deliveryFee = 10000
  const order = await Order.create({
    number, customer: customer._id, email: customer.email, address, status, createdAt: at,
    subtotal: sum('subtotal'), discount: sum('shopDiscount') + sum('platformDiscount'), deliveryFee, total: sum('total') + deliveryFee,
    payment: { method, status: paid || (method === 'cod' && status === 'delivered') ? 'paid' : 'pending', ref: method !== 'cod' && paid ? `SAMPLE-${number}` : '' },
  })
  for (const [i, part] of parts.entries()) {
    const steps = ORDER_FLOW.includes(all[i]) ? ORDER_FLOW.slice(0, ORDER_FLOW.indexOf(all[i]) + 1) : ['pending', all[i]]
    const history = steps.map((step, n) => ({ status: step, at: new Date(at.getTime() + n * DAY / 2) }))
    const saved = await SubOrder.create({ ...part, order: order._id, number, status: all[i], history, createdAt: at, refundDue: all[i] === 'rejected' && method !== 'cod' && paid, refundAmount: all[i] === 'rejected' && method !== 'cod' && paid ? part.total : null })
    if (all[i] === 'delivered') await Commission.create({ subOrder: saved._id, seller: part.seller, rate: part.commissionRate, amount: part.commission, net: part.net, availableAt: new Date(history.at(-1).at.getTime() + PAYOUT_DELAY_DAYS * DAY) })
  }
  return order
}

// [days ago, buyer (0 or 1), method, [[product number, quantity], ...], status of each shop's part]
const D = 'delivered'
export const SAMPLE_ORDERS = [
  [140, 0, 'cod', [[1, 2]], [D]], [122, 1, 'esewa', [[8, 1], [6, 1]], [D, D]], [104, 1, 'cod', [[17, 1]], [D]], [90, 0, 'khalti', [[12, 2]], [D]],
  [75, 1, 'cod', [[5, 1], [1, 1]], [D]], [61, 0, 'cod', [[6, 1]], ['rejected']], [48, 0, 'esewa', [[8, 2]], [D]], [33, 1, 'cod', [[17, 2], [12, 1]], [D, D]],
  [20, 1, 'cod', [[5, 1]], [D]], [5, 0, 'khalti', [[1, 1], [6, 1]], [D, 'shipped']], [3, 1, 'cod', [[12, 2]], ['processing']],
  [2, 0, 'esewa', [[17, 1]], ['accepted']], [1, 1, 'cod', [[8, 1], [12, 1]], ['pending', 'pending']], [0, 0, 'cod', [[5, 2]], ['pending']],
]
