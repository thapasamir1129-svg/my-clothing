import { expect, test } from 'vitest'
import { lastMonths, toOrder } from './orders.js'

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
