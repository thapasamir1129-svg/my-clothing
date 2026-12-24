import request from 'supertest'
import { expect, test } from 'vitest'
import { useCatalogApp } from './catalog-helpers.js'

const ctx = useCatalogApp()

test('search, filters, sorting and pages', async () => {
  const { add } = await ctx.shop()
  await add()
  await add({ sku: 'B', name: 'Wool scarf', gender: 'Unisex', price: 50000, variants: [{ color: 'Red', size: 'Free', stock: 1 }] })
  await add({ sku: 'C', name: 'Denim jacket', gender: 'Women', brand: 'Koshi', price: 300000, discountPrice: 200000 })
  const names = async (query) => { const { body } = await request(ctx.app).get(`/api/v1/products?sort=low&${query}`).expect(200); return body.data.map((p) => p.name) }
  const cases = [
    ['', ['Wool scarf', 'Plain tee', 'Denim jacket']],
    ['q=denim', ['Denim jacket']],
    ['gender=Men', ['Wool scarf', 'Plain tee']],
    ['min=100000&max=200000', ['Plain tee', 'Denim jacket']],
    ['sale=1', ['Denim jacket']],
    ['brand=Koshi,Himal&category=men&sub=tees', ['Wool scarf', 'Plain tee', 'Denim jacket']],
    ['color=White&size=M', []], // white only comes in L
    ['color=White&inStock=1', []], // white is sold out
    ['limit=1&page=2', ['Plain tee']],
    ['category=nope', []],
    ['q=plain+himal', ['Plain tee']],
    ['q=jack', ['Denim jacket']], // start of a word
    ['q=men', ['Wool scarf', 'Plain tee', 'Denim jacket']], // all are in the Men category
    ['q=ouse', []], // not the middle of a word
    ['q=thread+scarf', ['Wool scarf']], // shop name
    ['q=.*', []],
    ['section=Men&sub=Tees,Other', ['Wool scarf', 'Plain tee', 'Denim jacket']],
  ]
  const found = await Promise.all(cases.map(async ([query]) => [query, await names(query)])) // they only read, so ask all at once
  expect(found).toEqual(cases)
  await request(ctx.app).get('/api/v1/products?sort=evil').expect(422)
  await request(ctx.app).get('/api/v1/products?q[$ne]=x').expect(200)
})

test('sold-out products come last, and products can be asked for by ID', async () => {
  const { add } = await ctx.shop()
  const gone = await add({ sku: 'A', name: 'Gone', price: 100, variants: [{ color: 'Black', size: 'M', stock: 0 }] })
  const tee = await add()
  const get = async (query) => (await request(ctx.app).get(`/api/v1/products?${query}`).expect(200)).body.data.map((p) => p.name)
  expect(await get('sort=low')).toEqual(['Plain tee', 'Gone'])
  expect(await get(`ids=${gone.id}`)).toEqual(['Gone'])
  await request(ctx.app).get('/api/v1/products?ids=nope').expect(422)
  await request(ctx.app).get(`/api/v1/products/${tee.id}`).expect(200) // by ID as well as by address
  const again = await request(ctx.app).get(`/api/v1/products/${tee.slug}`)
  expect(again.body.data.views).toBe(1)
})

test('filter counts leave out their own filter and look at one variant at a time', async () => {
  const { add } = await ctx.shop()
  await add({ variants: [{ color: 'Black', size: 'M', stock: 3 }, { color: 'White', size: 'L', stock: 0 }] })
  await add({ sku: 'B', brand: 'Koshi', variants: [{ color: 'Black', size: 'L', stock: 1 }] })
  const counts = async (query) => {
    const { data } = (await request(ctx.app).get(`/api/v1/products/filters?${query}`).expect(200)).body
    return Object.fromEntries(Object.entries(data).map(([k, all]) => [k, Object.fromEntries(all.map((o) => [o.value, o.count]))]))
  }
  expect(await counts('')).toEqual({ category: { Men: 2 }, sub: { Tees: 2 }, brand: { Himal: 1, Koshi: 1 }, size: { L: 2, M: 1 }, color: { Black: 2, White: 1 } })
  expect(await counts('brand=Koshi&size=L')).toMatchObject({ category: { Men: 1 }, brand: { Himal: 1, Koshi: 1 }, size: { L: 1, M: 0 }, color: { Black: 1, White: 0 } })
  expect((await counts('color=White&inStock=1')).size).toEqual({ L: 0, M: 0 })
})

test('home page and shop list only show what shoppers may see', async () => {
  const { add } = await ctx.shop()
  await ctx.shop('waiting@shop.test', 'pending')
  await add({ discountPrice: 90000 })
  await add({ sku: 'B', name: 'Better deal', discountPrice: 50000 })
  const { data } = (await request(ctx.app).get('/api/v1/home').expect(200)).body
  expect(data.deals.map((p) => p.name)).toEqual(['Better deal', 'Plain tee'])
  expect(data.samples).toHaveLength(1)
  const shops = await request(ctx.app).get('/api/v1/shops').expect(200)
  expect(shops.body.data).toHaveLength(1)
  expect(JSON.stringify(shops.body)).not.toMatch(/pan|bank/)
})
