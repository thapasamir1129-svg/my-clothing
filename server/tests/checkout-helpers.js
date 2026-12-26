import { randomUUID } from 'node:crypto'
import { beforeEach } from 'vitest'
import { Cart } from '../src/models/Cart.js'
import { Coupon } from '../src/models/Coupon.js'
import { Notification } from '../src/models/Notification.js'
import { ReturnRequest } from '../src/models/ReturnRequest.js'
import { Review } from '../src/models/Review.js'
import { Setting } from '../src/models/Setting.js'
import { useOrderApp } from './catalog-helpers.js'

export const API = '/api/v1'
export const address = { name: 'Gita Rai', phone: '9811111111', line: 'Ward 1', city: 'Patan', district: 'Lalitpur' }

// Adds ctx.body([[product, qty]], changes), a valid order request, and ctx.place(agent, ...) which sends it.
export function useCheckoutApp() {
  const ctx = useOrderApp()
  const models = [Cart, Coupon, Notification, ReturnRequest, Review, Setting]
  beforeEach(async () => {
    await Promise.all(models.map((m) => m.init()))
    await Promise.all(models.map((m) => m.deleteMany()))
  })
  ctx.body = (items, changes) => ({
    key: randomUUID(), items: items.map(([p, qty]) => ({ product: p.id, variant: p.variants[0].id, qty })), address, email: 'gita@shop.test', method: 'cod',
    expectedTotal: items.reduce((sum, [p, qty]) => sum + p.finalPrice * qty, 10000), ...changes,
  })
  ctx.place = (agent, items, changes) => agent.post(`${API}/orders`).send(ctx.body(items, changes))
  return ctx
}
