import request from 'supertest'
import { expect, test } from 'vitest'
import { ADMIN, S } from './catalog-helpers.js'
import { API, useCheckoutApp } from './checkout-helpers.js'

const ctx = useCheckoutApp()

test('only buyers with a delivered order can review, once, and the rating follows', async () => {
  const [admin, shop, buyer, other] = await Promise.all([ctx.admin(), ctx.shop(), ctx.signUp({ email: 'gita@shop.test' }), ctx.signUp({ email: 'o@shop.test' })])
  const p = await shop.add()
  await ctx.order([[p, 1]], { customer: { _id: buyer.user.id, email: 'gita@shop.test' }, statuses: ['delivered'] })
  const review = (who, rating) => who.agent.post(`${API}/products/${p.id}/reviews`).send({ rating, text: 'Nice' })
  await review(other, 1).expect(403)
  await review(buyer, 6).expect(422)
  const { reviews: [r] } = (await review(buyer, 4).expect(201)).body.data
  await review(buyer, 5).expect(409)
  const found = async (rating) => (await request(ctx.app).get(`${API}/products?rating=${rating}`).expect(200)).body.data
  expect(await found(4)).toMatchObject([{ rating: 4, ratingCount: 1 }])
  expect(await found(5)).toEqual([])
  await admin.put(`${ADMIN}/reviews/${r.id}/hidden`).send({ hidden: true }).expect(200)
  expect(await found(4)).toEqual([])
  expect((await request(ctx.app).get(`${API}/products/${p.id}/opinions`)).body.data.reviews).toEqual([])
})

test('a question shows once the right shop answers it', async () => {
  const [a, b, buyer] = await Promise.all([ctx.shop('a@shop.test'), ctx.shop('b@shop.test'), ctx.signUp({ email: 'gita@shop.test' })])
  const p = await a.add()
  const { id } = (await buyer.agent.post(`${API}/products/${p.id}/questions`).send({ text: 'Warm?' }).expect(201)).body.data
  const shown = async () => (await request(ctx.app).get(`${API}/products/${p.id}/opinions`)).body.data.questions
  expect(await shown()).toEqual([])
  const answer = (who) => who.agent.put(`${S}/questions/${id}/answer`).send({ text: 'Yes' })
  await answer(b).expect(404)
  await answer(a).expect(200)
  expect(await shown()).toMatchObject([{ text: 'Warm?', answer: 'Yes' }])
})

test('people waiting for a product hear once when it is back', async () => {
  const [a, buyer] = await Promise.all([ctx.shop(), ctx.signUp({ email: 'gita@shop.test' })])
  const p = await a.add({ variants: [{ color: 'Black', size: 'M', stock: 0 }] })
  await buyer.agent.put(`${API}/products/${p.id}/waiting`).expect(200)
  const stock = (n) => a.agent.put(`${S}/products/${p.id}/stock`).send({ variants: [{ id: p.variants[0].id, stock: n }] }).expect(200)
  await stock(2)
  await stock(3)
  expect((await buyer.agent.get(`${API}/notifications`)).body.data.map((n) => n.text)).toEqual(['Plain tee is back in stock.'])
  await buyer.agent.put(`${API}/products/${p.id}/waiting`).expect(409)
})

test('shops manage only their own coupons', async () => {
  const [admin, a, b] = await Promise.all([ctx.admin(), ctx.shop('a@shop.test'), ctx.shop('b@shop.test')])
  const { id } = (await a.agent.post(`${S}/coupons`).send({ code: 'shop10', type: 'percent', value: 10 }).expect(201)).body.data
  await a.agent.post(`${S}/coupons`).send({ code: 'BIG', type: 'percent', value: 95 }).expect(422)
  await admin.post(`${ADMIN}/coupons`).send({ code: 'SHOP10', type: 'flat', value: 10000 }).expect(409)
  await b.agent.patch(`${S}/coupons/${id}`).send({ active: false }).expect(404)
  await b.agent.delete(`${S}/coupons/${id}`).expect(404)
  expect((await b.agent.get(`${S}/coupons`)).body.data).toEqual([])
  expect((await admin.get(`${ADMIN}/coupons`)).body.data).toMatchObject([{ code: 'SHOP10', shop: 'Thread House' }])
})
