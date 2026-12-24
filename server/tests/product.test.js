import request from 'supertest'
import { expect, test } from 'vitest'
import { S, useCatalogApp } from './catalog-helpers.js'

const ctx = useCatalogApp()

test('a product gets its own SKU per colour and size, totals and an address', async () => {
  const { add } = await ctx.shop()
  const p = await add({ discountPrice: 80000, sold: 999, hidden: true, seller: 'x' })
  expect(p).toMatchObject({ sku: 'TEE-1', stock: 3, finalPrice: 80000, sold: 0, hidden: false, listed: true, category: { name: 'Men' }, seller: { shopName: 'Thread House' } })
  expect(p.variants.map((v) => v.sku)).toEqual(['TEE-1-BLACK-M', 'TEE-1-WHITE-L'])
  const seen = await request(ctx.app).get(`/api/v1/products/${p.slug}`).expect(200)
  expect(seen.body.data.id).toBe(p.id)
  expect(JSON.stringify(seen.body)).not.toMatch(/"pan"|accountLast4|owner/)
})

test('bad products are refused with a reason for each field', async () => {
  const { agent, add } = await ctx.shop()
  const post = async (changes, status) => (await agent.post(`${S}/products`).send({ ...ctx.tee, ...changes }).expect(status)).body.error.fields
  expect(await post({ price: 10.5 }, 422)).toHaveProperty('price')
  expect(await post({ discountPrice: 100000 }, 422)).toEqual({ discountPrice: 'Discount price must be below the price.' })
  expect(await post({ variants: [ctx.tee.variants[0], ctx.tee.variants[0]] }, 422)).toHaveProperty('variants')
  expect(await post({ subcategory: ctx.men.id }, 422)).toHaveProperty('subcategory')
  await add()
  expect(await post({ sku: 'TEE-1' }, 409)).toEqual({ sku: 'That SKU is already used.' })
})

test('editing keeps variant IDs, and price rules still apply to small changes', async () => {
  const { agent, add } = await ctx.shop()
  const p = await add()
  const patch = (body) => agent.patch(`${S}/products/${p.id}`).send(body)
  await patch({ discountPrice: 200000 }).expect(422)
  const { data } = (await patch({ discountPrice: 50000, variants: [{ color: 'Black', size: 'M', stock: 9 }, { color: 'Red', size: 'M', stock: 1 }] }).expect(200)).body
  expect(data).toMatchObject({ finalPrice: 50000, stock: 10, name: 'Plain tee' })
  expect(data.variants[0].id).toBe(p.variants[0].id)
  const stocked = await agent.put(`${S}/products/${p.id}/stock`).send({ variants: [{ id: p.variants[0].id, stock: 2 }] }).expect(200)
  expect(stocked.body.data.stock).toBe(3)
  await agent.put(`${S}/products/${p.id}/stock`).send({ variants: [{ id: p.variants[0].id, stock: -1 }] }).expect(422)
})

test('a seller cannot see or change another shop\'s products', async () => {
  const p = await (await ctx.shop()).add()
  const { agent } = await ctx.shop('other@shop.test')
  expect((await agent.get(`${S}/products`).expect(200)).body.total).toBe(0)
  await agent.patch(`${S}/products/${p.id}`).send({ price: 1 }).expect(404)
  await agent.put(`${S}/products/${p.id}/stock`).send({ variants: [{ id: p.variants[0].id, stock: 0 }] }).expect(404)
  await agent.delete(`${S}/products/${p.id}`).expect(404)
})
