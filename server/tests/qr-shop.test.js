import request from 'supertest'
import { expect, test } from 'vitest'
import { Seller } from '../src/models/Seller.js'
import { StoredImage } from '../src/models/StoredImage.js'
import { ADMIN, S } from './catalog-helpers.js'
import { API } from './checkout-helpers.js'
import { PNG, useQrApp } from './qr-helpers.js'

const ctx = useQrApp()

test('a seller adds, changes and removes the QR and account name', async () => {
  const { agent } = await ctx.shop()
  const put = (body) => agent.put(`${S}/qr`).send(body)
  expect((await put({ accountName: 'Sita' }).expect(422)).body.error.fields).toHaveProperty('image')
  const first = (await put({ accountName: 'Sita', image: PNG }).expect(200)).body.data.qr
  expect(first.accountName).toBe('Sita')
  const picture = await request(ctx.app).get(`${API}/shops/qr/${first.image}`).expect(200)
  expect(picture.headers['content-type']).toBe('image/png')
  expect(picture.body.equals(Buffer.from(PNG.split(',')[1], 'base64'))).toBe(true)

  expect((await put({ accountName: 'Sita Rai' }).expect(200)).body.data.qr).toEqual({ accountName: 'Sita Rai', image: first.image })
  const second = (await put({ accountName: 'Sita Rai', image: PNG }).expect(200)).body.data.qr
  expect(second.image).not.toBe(first.image)
  await request(ctx.app).get(`${API}/shops/qr/${first.image}`).expect(404)

  expect((await agent.delete(`${S}/qr`).expect(200)).body.data.qr).toBeNull()
  expect(await StoredImage.countDocuments()).toBe(0)
})

test('only the owner can change a shop\'s QR', async () => {
  const [a, b, buyer, admin] = [await ctx.qrShop(), await ctx.shop('other@shop.test'), await ctx.signUp({ email: 'gita@shop.test' }), await ctx.admin()]
  const before = (await Seller.findById(a.id)).qr.image
  // There is no way to name another shop: extra fields are ignored and the login decides.
  await b.agent.put(`${S}/qr`).send({ accountName: 'Thief', image: PNG, seller: a.id, id: a.id }).expect(200)
  await b.agent.delete(`${S}/qr`).expect(200)
  await b.agent.patch(`${S}/shop`).send({ address: 'Patan', qr: { accountName: 'Thief' } }).expect(200)
  for (const agent of [buyer.agent, admin]) {
    await agent.put(`${S}/qr`).send({ accountName: 'Thief', image: PNG }).expect(403)
    await agent.delete(`${S}/qr`).expect(403)
  }
  await request(ctx.app).put(`${S}/qr`).send({ accountName: 'Thief', image: PNG }).expect(401)
  expect((await Seller.findById(a.id)).qr).toMatchObject({ accountName: 'Sita Shop', image: before })
  const waiting = await ctx.shop('new@shop.test', 'pending')
  await waiting.agent.put(`${S}/qr`).send({ accountName: 'New', image: PNG }).expect(403)
  expect((await admin.get(`${ADMIN}/sellers`).expect(200)).body.data.find((s) => s.id === a.id).qr.accountName).toBe('Sita Shop')
})

test('only real pictures of up to 1 MB are accepted', async () => {
  const { agent } = await ctx.shop()
  const send = (image) => agent.put(`${S}/qr`).send({ accountName: 'Sita', image })
  const of = (type, bytes) => `data:${type};base64,${Buffer.from(bytes).toString('base64')}`
  for (const bad of ['hello', of('image/svg+xml', '<svg onload="alert(1)"/>'), of('image/png', '<script>alert(1)</script>'), 'https://evil.test/qr.png']) expect((await send(bad).expect(422)).body.error.fields).toHaveProperty('image')
  const big = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(1_000_000)])
  expect((await send(of('image/png', big)).expect(422)).body.error.fields.image).toContain('1 MB')
  await send(of('image/png', big.subarray(0, 900_000))).expect(200)
  // Other addresses still refuse large requests.
  await agent.patch(`${S}/shop`).send({ description: 'x'.repeat(200_000) }).expect(413)
})

test('QR is offered on the site only while an open shop has one', async () => {
  const methods = async () => (await request(ctx.app).get(`${API}/site`).expect(200)).body.data.paymentMethods
  expect(await methods()).toEqual(['cod'])
  const a = await ctx.qrShop()
  expect(await methods()).toEqual(['cod', 'qr'])
  await Seller.updateOne({ _id: a.id }, { suspended: true })
  expect(await methods()).toEqual(['cod'])
})

test('switched off, QR is not offered or accepted, but orders already placed with it can be finished', async () => {
  const [a, buyer] = [await ctx.qrShop(), await ctx.signUp({ email: 'gita@shop.test' })]
  const p = await a.add()
  const old = await ctx.qrOrder(buyer.agent, [p], [a])
  ctx.app.get('config').qrEnabled = false

  expect((await request(ctx.app).get(`${API}/site`)).body.data).toMatchObject({ qrEnabled: false, paymentMethods: ['cod'] })
  const { items } = ctx.body([[p, 1]])
  expect((await request(ctx.app).post(`${API}/checkout/quote`).send({ items, district: 'Lalitpur' }).expect(200)).body.data.shops[0].qr).toBe(false)
  await buyer.agent.post(`${API}/orders`).send(ctx.body([[p, 1]], { method: 'qr', qrShops: [a.id] })).expect(422)
  await a.agent.put(`${S}/qr`).send({ accountName: 'Sita', image: PNG }).expect(403)
  await ctx.place(buyer.agent, [[p, 1]]).expect(201)

  await ctx.prove(buyer.agent, old, 'TXN123456').expect(201)
  expect((await ctx.decide(a, old.number, 'confirmed')).status).toBe(200)
  await a.agent.delete(`${S}/qr`).expect(200)
})
