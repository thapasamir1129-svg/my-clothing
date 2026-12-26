import { expect, test } from 'vitest'
import { landingPath } from './landing.js'

test('after login each account goes to its own area', () => {
  const [customer, seller, admin] = ['customer', 'seller', 'admin'].map((role) => ({ role }))
  expect([customer, seller, admin].map((u) => landingPath(u))).toEqual(['/account', '/seller', '/admin'])
  expect(landingPath(customer, '/checkout')).toBe('/checkout')
  expect(landingPath(seller, '/seller/orders/MC-1')).toBe('/seller/orders/MC-1')
  expect(landingPath(customer, '/seller')).toBe('/account')
  expect(landingPath(seller, '/checkout')).toBe('/seller')
  expect(landingPath(seller, '/admin')).toBe('/seller')
  expect(landingPath(customer, '/admin/orders')).toBe('/account')
})
