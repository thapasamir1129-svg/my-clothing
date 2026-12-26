import { expect, test } from 'vitest'
import { couponProblem, priceOrder, shareOut } from '../src/services/pricing.service.js'

const settings = { feeValley: 10000, feeOutside: 20000, freeFrom: 500000 }
const line = (shop, finalPrice, qty = 1) => ({ product: { finalPrice, seller: { id: shop } }, qty })
const coupon = (extra) => ({ active: true, type: 'percent', value: 10, min: 0, used: 0, maxUses: null, endsAt: null, seller: null, ...extra })

test('delivery depends on the district, and is free from the set amount', () => {
  const fee = (price, district, s = settings) => priceOrder({ lines: [line('A', price)], settings: s, district }).deliveryFee
  expect([fee(100000, 'Lalitpur'), fee(100000, 'Kaski'), fee(500000, 'Kaski'), fee(900000, 'Kaski', { ...settings, freeFrom: 0 })]).toEqual([10000, 20000, 0, 20000])
})

test('a shared discount always adds up to the last paisa', () => {
  for (const [discount, amounts] of [[1000, [3333, 3333, 3334]], [7, [100, 200, 5]], [1, [50, 50]]]) {
    const shares = shareOut(discount, amounts)
    expect(shares.reduce((a, b) => a + b)).toBe(discount)
    expect(shares.every((s, i) => s >= 0 && s <= amounts[i])).toBe(true)
  }
})

test('a sitewide coupon is shared by all shops, and a shop coupon covers only that shop', () => {
  const lines = [line('A', 100000), line('B', 300000)]
  expect(priceOrder({ lines, settings, couponCode: 'X', coupon: coupon(), district: 'Kathmandu' })).toMatchObject({ discount: 40000, total: 370000, discounts: { A: { platform: 10000 }, B: { platform: 30000 } } })
  expect(priceOrder({ lines, settings, couponCode: 'X', coupon: coupon({ seller: 'A' }), district: 'Kathmandu' })).toMatchObject({ discount: 10000, discounts: { A: { shop: 10000 } } })
  expect(priceOrder({ lines: [line('A', 5000)], settings, couponCode: 'X', coupon: coupon({ type: 'flat', value: 20000 }), district: 'Kathmandu' })).toMatchObject({ discount: 5000, total: 10000 })
})

test('a coupon that cannot be used says why and takes nothing off', () => {
  const now = new Date('2026-12-24')
  const why = (extra, eligible = 100000) => couponProblem(coupon(extra), eligible, now)
  expect(why({})).toBe('')
  expect([why({ active: false }), why({ endsAt: new Date('2026-12-23') }), why({ maxUses: 2, used: 2 }), why({}, 0), why({ min: 150000 })].every(Boolean)).toBe(true)
  expect(why({ min: 150000 })).toContain('Rs. 500')
  expect(priceOrder({ lines: [line('A', 100000)], settings, couponCode: 'NOPE', coupon: null, district: 'Kathmandu' })).toMatchObject({ discount: 0, couponError: 'That coupon code is not valid.', total: 110000 })
})
