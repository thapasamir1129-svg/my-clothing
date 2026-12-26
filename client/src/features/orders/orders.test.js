import { expect, test } from 'vitest'
import { exactMoney } from '../../lib/utils.js'
import { lastMonths, toBuyerOrder, toOrder } from './orders.js'

test('orders are shown in rupees, with Nepal dates and readable words', () => {
  const o = toOrder({
    number: 'MC-1', createdAt: '2026-12-23T19:00:00Z', status: 'pending', steps: [], items: [{ product: 'p', price: 85050, qty: 1 }], subtotal: 85050, discount: 0, total: 85050, commission: 8505, net: 76545,
    payment: { method: 'cod', status: 'pay_on_delivery', ref: '' }, address: { name: 'A' }, email: 'a@b.c', history: [{ status: 'pending', at: '2026-12-23T19:00:00Z' }],
  })
  expect(o).toMatchObject({ id: 'MC-1', date: '2026-12-24', status: 'Pending', total: 850.5, payment: { method: 'Cash on Delivery', status: 'Pay on delivery' }, address: { email: 'a@b.c' } })
})

test('the sales chart shows empty months too, across a new year', () => {
  expect(lastMonths([{ month: '2026-12', sales: 5000 }], 3, 'sales', new Date('2027-01-10T06:00:00Z'))).toEqual([['Nov 2026', 0], ['Dec 2026', 50], ['Jan 2027', 0]])
})

test('a buyer sees the exact amount for each shop, and which shop is still checking', () => {
  const part = { id: '1', shop: 'A', status: 'pending', items: [], history: [], method: 'qr', payment: 'payment_pending_verification', due: 105050, qr: { amount: 105050, expiresAt: '2026-12-26T06:15:00Z' } }
  const o = toBuyerOrder({ number: 'MC-1', createdAt: '2026-12-26T05:15:00Z', status: 'pending', subtotal: 0, discount: 0, deliveryFee: 0, total: 0, payment: { method: 'qr', status: 'payment_pending_verification' }, parts: [part, { ...part, method: 'cod', payment: 'pay_on_delivery', qr: null }] })
  expect(o.payment).toMatchObject({ method: "Pay to seller's QR", status: 'Payment pending verification', canPay: false })
  expect(o.parts[0]).toMatchObject({ payment: 'Payment pending verification', qr: { amount: 1050.5, sendBefore: '12:00 PM' } })
  expect(o.parts[1]).toMatchObject({ method: 'Cash on Delivery', qr: null })
  expect([exactMoney(1050.5), exactMoney(110000)]).toEqual(['Rs. 1,050.50', 'Rs. 1,10,000'])
})
