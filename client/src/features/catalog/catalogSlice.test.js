import { expect, test } from 'vitest'
import { toProduct, toShop } from './catalogSlice.js'

test('turns paisa into rupees and variants into colours and sizes', () => {
  const p = toProduct({
    id: '1', seller: { id: 's' }, category: { id: 'c', name: 'Men' }, subcategory: { id: 't', name: 'Tees' }, price: 110000, discountPrice: null, stock: 3, images: [], hidden: true, createdAt: '2026-12-24T10:00:00Z',
    variants: [{ color: 'Black', size: 'M' }, { color: 'Black', size: 'L' }, { color: 'White', size: 'M' }],
  })
  expect(p).toMatchObject({ price: 1100, discountPrice: 0, colors: ['Black', 'White'], sizes: ['M', 'L'], active: false, added: '2026-12-24', sub: 'Tees' })
})

test('shop status is shown with a capital, and public shops have none', () => {
  expect(toShop({ id: 's', status: 'pending', createdAt: '2026-12-24T10:00:00Z' })).toEqual({ id: 's', status: 'Pending', date: '2026-12-24' })
  expect(toShop({ id: 's' })).toEqual({ id: 's' })
})
