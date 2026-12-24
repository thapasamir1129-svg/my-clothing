import request from 'supertest'
import { expect, test } from 'vitest'
import { Product } from '../src/models/Product.js'
import { S } from './catalog-helpers.js'
import { API, useCheckoutApp } from './checkout-helpers.js'

const ctx = useCheckoutApp()

test('a guest orders without an account, gets an email and can track it with their mobile number', async () => {
  const a = await ctx.shop()
  const p = await a.add()
  const guest = request(ctx.app)
  const { data } = (await guest.post(`${API}/orders/guest`).send(ctx.body([[p, 1]])).expect(201)).body
  expect(ctx.sendEmail.mock.calls.at(-1)[0]).toMatchObject({ to: 'gita@shop.test', text: expect.stringContaining(data.number) })
  const track = (number, phone) => guest.post(`${API}/orders/track`).send({ number, phone })
  await track(data.number, '9800000001').expect(404)
  const found = (await track(data.number.slice(3), '9811111111').expect(200)).body.data
  expect(found).toMatchObject({ number: data.number, parts: [{ canCancel: false }] })
  expect(found.address ?? found.email).toBeUndefined()
  await a.agent.put(`${S}/orders/${data.number}/status`).send({ status: 'accepted' }).expect(200)
  expect(ctx.sendEmail.mock.calls.at(-1)[0].text).toContain('is accepted')
})

test('a customer cannot see or cancel someone else’s order', async () => {
  const [a, x, y] = await Promise.all([ctx.shop(), ctx.signUp({ email: 'x@shop.test' }), ctx.signUp({ email: 'y@shop.test' })])
  const p = await a.add()
  const { number, parts } = (await ctx.place(x.agent, [[p, 1]]).expect(201)).body.data
  await Promise.all([y.agent.get(`${API}/orders/${number}`).expect(404), y.agent.put(`${API}/orders/${number}/parts/${parts[0].id}/cancelled`).expect(404), request(ctx.app).get(`${API}/orders`).expect(401)])
  const lists = await Promise.all([x, y].map((who) => who.agent.get(`${API}/orders`)))
  expect(lists.map((l) => l.body.total)).toEqual([1, 0])
})
