import { beforeEach, expect, test } from 'vitest'
import { Cart } from '../src/models/Cart.js'
import { S, useCatalogApp } from './catalog-helpers.js'

const ctx = useCatalogApp()
const V = '/api/v1'
const lines = (res) => res.body.data.map((l) => [l.product.name, l.qty])

beforeEach(async () => {
  await Promise.all([Cart].map((m) => m.init()))
  await Promise.all([Cart].map((m) => m.deleteMany()))
})

test('the bag checks stock and always shows the current price', async () => {
  const shop = await ctx.shop()
  const p = await shop.add()
  const [m, l] = p.variants.map((v) => v.id)
  const { agent } = await ctx.signUp()
  const add = (variant, qty) => agent.post(`${V}/cart/items`).send({ product: p.id, variant, qty, price: 1 })
  await add(m, 2).expect(201)
  expect(lines(await add(m, 1).expect(201))).toEqual([['Plain tee', 3]])
  expect((await add(m, 1).expect(409)).body.error.message).toBe('Only 3 in stock in this colour and size.')
  await add(l, 1).expect(409) // sold out
  await add(p.id, 1).expect(404) // no such variant
  await add(m, 0).expect(422)
})

test('the bag follows price changes, and numbers can be changed or removed', async () => {
  const shop = await ctx.shop()
  const p = await shop.add()
  const m = p.variants[0].id
  const { agent } = await ctx.signUp()
  await agent.post(`${V}/cart/items`).send({ product: p.id, variant: m, qty: 3 }).expect(201)
  await shop.agent.patch(`${S}/products/${p.id}`).send({ price: 70000 }).expect(200)
  expect((await agent.get(`${V}/cart`)).body.data[0].product.finalPrice).toBe(70000)
  const put = (qty) => agent.put(`${V}/cart/items/${m}`).send({ qty })
  await put(4).expect(409)
  expect(lines(await put(1).expect(200))).toEqual([['Plain tee', 1]])
  expect(lines(await put(0).expect(200))).toEqual([])
  await put(1).expect(404)
})

test('quick clicks at the same time are all counted', async () => {
  const p = await (await ctx.shop()).add({ variants: [{ color: 'Black', size: 'M', stock: 10 }] })
  const { agent } = await ctx.signUp()
  const add = () => agent.post(`${V}/cart/items`).send({ product: p.id, variant: p.variants[0].id, qty: 1 }).expect(201)
  await Promise.all([add(), add(), add()])
  expect(lines(await agent.get(`${V}/cart`))).toEqual([['Plain tee', 3]])
})

test('a guest bag joins the account once, up to the stock, and gone products drop out', async () => {
  const shop = await ctx.shop()
  const p = await shop.add()
  const { agent } = await ctx.signUp()
  const items = [{ product: p.id, variant: p.variants[0].id, qty: 9 }, { product: p.id, variant: p.variants[1].id, qty: 1 }]
  const merge = () => agent.post(`${V}/cart/merge`).send({ items }).expect(200)
  expect(lines(await merge())).toEqual([['Plain tee', 3]])
  expect(lines(await merge())).toEqual([['Plain tee', 3]])
  await shop.agent.delete(`${S}/products/${p.id}`).expect(200)
  expect(lines(await agent.get(`${V}/cart`))).toEqual([])
})
