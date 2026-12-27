import { createServer } from 'node:net'
import request from 'supertest'
import { afterEach, expect, test, vi } from 'vitest'
import { Order } from '../src/models/Order.js'
import { Product } from '../src/models/Product.js'
import { createMailer, emailsFinished } from '../src/services/email.service.js'
import { API, useCheckoutApp } from './checkout-helpers.js'

const ctx = useCheckoutApp()
afterEach(() => vi.restoreAllMocks())

test('an order is answered while the email server is still silent, and trying again makes no second order', async () => {
  let release
  ctx.sendEmail.mockImplementation(() => new Promise((resolve) => { release = resolve }))
  const p = await (await ctx.shop()).add()
  const body = ctx.body([[p, 1]])
  const send = () => request(ctx.app).post(`${API}/orders/guest`).timeout(5000).send(body).expect(201)
  const [first, again] = [await send(), await send()]
  expect(again.body.data.number).toBe(first.body.data.number)
  expect(ctx.sendEmail).toHaveBeenCalledOnce()
  expect([await Order.countDocuments(), (await Product.findById(p.id)).stock]).toEqual([1, 2])
  release()
  await emailsFinished()
})

test('a failed order email is logged without private details, and the order stands', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  ctx.sendEmail.mockRejectedValue(Object.assign(new Error('Rejected: <gita@shop.test>'), { code: 'EENVELOPE', responseCode: 550 }))
  const p = await (await ctx.shop()).add()
  await request(ctx.app).post(`${API}/orders/guest`).send(ctx.body([[p, 1]])).expect(201)
  await emailsFinished()
  expect(log.mock.calls).toEqual([['Order email not sent:', 'EENVELOPE 550']])
  expect(await Order.countDocuments()).toBe(1)
})

test('gives up quickly on an email server that never speaks', async () => {
  const sockets = [], silent = createServer((s) => { sockets.push(s); s.on('error', () => {}) })
  await new Promise((resolve) => silent.listen(0, '127.0.0.1', resolve))
  try {
    const send = createMailer({ smtpUrl: `smtp://127.0.0.1:${silent.address().port}`, from: 'shop@shop.test', timeout: 300 })
    const begun = Date.now()
    await expect(send({ to: 'a@shop.test', subject: 'Hi', text: 'Hi' })).rejects.toMatchObject({ code: 'ETIMEDOUT' })
    expect(Date.now() - begun).toBeLessThan(3000)
  } finally {
    sockets.forEach((s) => s.destroy())
    await new Promise((resolve) => silent.close(resolve))
  }
})
