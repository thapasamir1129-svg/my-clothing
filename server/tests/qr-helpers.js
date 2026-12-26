import request from 'supertest'
import { beforeEach } from 'vitest'
import { PaymentProof } from '../src/models/PaymentProof.js'
import { StoredImage } from '../src/models/StoredImage.js'
import { S } from './catalog-helpers.js'
import { API, useCheckoutApp } from './checkout-helpers.js'

export const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

// Adds shops with a QR, orders paid by QR and the buyer's proof of payment.
export function useQrApp() {
  const ctx = useCheckoutApp()
  beforeEach(async () => {
    ctx.app.get('config').qrEnabled = true
    await Promise.all([PaymentProof, StoredImage].map((m) => m.init()))
    await Promise.all([PaymentProof, StoredImage].map((m) => m.deleteMany()))
  })
  ctx.qrShop = async (email, accountName = 'Sita Shop') => {
    const shop = await ctx.shop(email)
    await shop.agent.put(`${S}/qr`).send({ accountName, image: PNG }).expect(200)
    return shop
  }
  // Orders one of each product. shops: the ones the buyer expects to pay by QR. No agent: a guest.
  ctx.qrOrder = async (agent, products, shops, changes) => (await (agent || request(ctx.app)).post(`${API}/orders${agent ? '' : '/guest'}`)
    .send(ctx.body(products.map((p) => [p, 1]), { method: 'qr', qrShops: shops.map((s) => s.id), ...changes })).expect(201)).body.data
  ctx.prove = (agent, order, transactionId, more) => agent.post(`${API}/orders/${order.number}/parts/${(more?.part || order.parts[0]).id}/proof`).send({ transactionId, ...(more?.image && { image: more.image }) })
  // The seller's answer about the proof they are looking at.
  ctx.decide = async (shop, number, status, note = '') => {
    const { qr } = (await shop.agent.get(`${S}/orders/${number}`)).body.data
    return shop.agent.put(`${S}/orders/${number}/payment`).send({ proof: qr.proof, status, note })
  }
  return ctx
}
