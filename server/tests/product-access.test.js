import { createHash } from 'node:crypto'
import request from 'supertest'
import { expect, test } from 'vitest'
import { ADMIN, S, useCatalogApp } from './catalog-helpers.js'

const ctx = useCatalogApp()

test('shoppers do not see products that are hidden or from a suspended shop', async () => {
  const admin = await ctx.admin()
  const { agent, user, add } = await ctx.shop()
  const p = await add()
  const total = async () => (await request(ctx.app).get('/api/v1/products').expect(200)).body.total
  const hide = (hidden) => admin.put(`${ADMIN}/products/${p.id}/hidden`).send({ hidden }).expect(200)
  expect(await total()).toBe(1)
  await hide(true)
  expect(await total()).toBe(0)
  await request(ctx.app).get(`/api/v1/products/${p.slug}`).expect(404)
  await agent.patch(`${S}/products/${p.id}`).send({ hidden: false }).expect(200) // ignored
  expect(await total()).toBe(0)
})

test('suspending a seller hides their products until they are active again', async () => {
  const admin = await ctx.admin()
  const { user, add } = await ctx.shop()
  const p = await add()
  const total = async () => (await request(ctx.app).get('/api/v1/products').expect(200)).body.total
  await admin.put(`${ADMIN}/users/${user.id}/status`).send({ status: 'suspended' }).expect(200)
  expect(await total()).toBe(0)
  await admin.put(`${ADMIN}/users/${user.id}/status`).send({ status: 'active' }).expect(200)
  expect(await total()).toBe(1)
  await admin.delete(`${ADMIN}/products/${p.id}`).expect(200)
  expect(await total()).toBe(0)
})

test('uploads are signed for the seller\'s own folder, and only those photos are accepted', async () => {
  const { agent, id, add } = await ctx.shop()
  const { url, fields } = (await agent.post(`${S}/uploads`).expect(200)).body.data
  expect(url).toBe('https://api.cloudinary.com/v1_1/demo/image/upload')
  expect(fields.public_id).toMatch(`my-clothing/products/${id}/`)
  const { signature, api_key, ...signed } = fields
  const text = Object.keys(signed).sort().map((k) => `${k}=${signed[k]}`).join('&')
  expect(signature).toBe(createHash('sha1').update(`${text}secret`).digest('hex'))
  expect(JSON.stringify(fields)).not.toContain('"secret"')

  const p = await add({ images: [fields.public_id] })
  expect(p.images[0].url).toBe(`https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/${fields.public_id}`)
  for (const bad of ['https://evil.test/x.jpg', 'my-clothing/products/other/x']) await agent.patch(`${S}/products/${p.id}`).send({ images: [bad] }).expect(422)
  ctx.app.get('config').cloudinary = null
  expect((await agent.post(`${S}/uploads`).expect(503)).body.error.code).toBe('UPLOADS_OFF')
  await agent.patch(`${S}/products/${p.id}`).send({ images: [fields.public_id], name: 'New' }).expect(200) // photos already saved still work
})
