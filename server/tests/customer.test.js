import request from 'supertest'
import { beforeEach, expect, test } from 'vitest'
import { Address } from '../src/models/Address.js'
import { Wishlist } from '../src/models/Wishlist.js'
import { useCatalogApp } from './catalog-helpers.js'

const ctx = useCatalogApp()
const V = '/api/v1'

beforeEach(async () => {
  await Promise.all([Address, Wishlist].map((m) => m.init()))
  await Promise.all([Address, Wishlist].map((m) => m.deleteMany()))
})

test('wishlist: newest first, no repeats, private to each customer', async () => {
  const shop = await ctx.shop()
  const [a, b] = [await shop.add(), await shop.add({ sku: 'B' })]
  const { agent } = await ctx.signUp()
  const put = (id) => agent.put(`${V}/wishlist/${id}`)
  await put(a.id).expect(200)
  await put(b.id).expect(200)
  expect((await put(b.id).expect(200)).body.data).toEqual([b.id, a.id])
  await put(ctx.men.id).expect(404)
  expect((await agent.delete(`${V}/wishlist/${b.id}`).expect(200)).body.data).toEqual([a.id])
  const other = await ctx.signUp({ email: 'other@shop.test' })
  expect((await other.agent.get(`${V}/wishlist`)).body.data).toEqual([])
})

test('addresses can only be read and changed by their owner', async () => {
  const { agent } = await ctx.signUp()
  const home = { name: 'Sita', phone: '9811111111', line: 'Ward 10', city: 'Kathmandu', district: 'Kathmandu' }
  expect((await agent.post(`${V}/addresses`).send({ ...home, phone: '1' }).expect(422)).body.error.fields).toHaveProperty('phone')
  const [{ id }] = (await agent.post(`${V}/addresses`).send(home).expect(201)).body.data
  expect((await agent.put(`${V}/addresses/${id}`).send({ ...home, city: 'Patan' }).expect(200)).body.data).toEqual([{ ...home, id, city: 'Patan' }])
  const other = await ctx.signUp({ email: 'other@shop.test' })
  expect((await other.agent.get(`${V}/addresses`)).body.data).toEqual([])
  await other.agent.put(`${V}/addresses/${id}`).send(home).expect(404)
  await other.agent.delete(`${V}/addresses/${id}`).expect(404)
  expect((await agent.delete(`${V}/addresses/${id}`).expect(200)).body.data).toEqual([])
})

test('guests and sellers have no bag, wishlist or addresses on the server', async () => {
  const { agent } = await ctx.shop()
  for (const path of ['cart', 'wishlist', 'addresses']) {
    await request(ctx.app).get(`${V}/${path}`).expect(401)
    await agent.get(`${V}/${path}`).expect(403)
  }
})
