import { expect, test } from 'vitest'
import { overallStatus, splitBySeller } from '../src/services/order.service.js'

const line = (seller, price, qty, rate = null) => ({
  product: { _id: 'p', name: 'Tee', finalPrice: price, category: { name: 'Men' }, seller: { id: seller, _id: seller, commissionRate: rate }, variants: { id: () => ({ sku: 'T', color: 'Black', size: 'M' }) } }, variant: 'v', qty,
})

test('three shops make three parts, each with its own commission', () => {
  const parts = splitBySeller([line('A', 10000, 2), line('B', 5005, 1), line('C', 3000, 1, 0), line('A', 100, 1)])
  expect(parts.map((p) => [p.seller, p.items.length, p.subtotal, p.commission, p.net])).toEqual([['A', 2, 20100, 2010, 18090], ['B', 1, 5005, 501, 4504], ['C', 1, 3000, 0, 3000]])
})

test('a shop pays for its own coupon, and the marketplace pays for sitewide ones', () => {
  const [a, b] = splitBySeller([line('A', 10000, 1), line('B', 10000, 1)], { A: { shop: 1000 }, B: { platform: 1000 } })
  expect(a).toMatchObject({ total: 9000, commission: 900, net: 8100 })
  expect(b).toMatchObject({ total: 9000, commission: 1000, net: 9000 })
})

test('the customer sees one status for all parts', () => {
  const cases = [[['pending', 'pending'], 'pending'], [['pending', 'accepted'], 'processing'], [['shipped', 'accepted'], 'partly_shipped'], [['delivered', 'pending'], 'partly_delivered'],
    [['delivered', 'rejected'], 'delivered'], [['rejected', 'cancelled'], 'cancelled']]
  for (const [statuses, expected] of cases) expect(overallStatus(statuses)).toBe(expected)
})
