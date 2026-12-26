import request from 'supertest'
import { beforeEach, expect, test } from 'vitest'
import { Banner } from '../src/models/Banner.js'
import { Complaint } from '../src/models/Complaint.js'
import { Setting } from '../src/models/Setting.js'
import { Subscriber } from '../src/models/Subscriber.js'
import { ADMIN, useCatalogApp } from './catalog-helpers.js'

const V = '/api/v1'
const ctx = useCatalogApp()
const models = [Banner, Complaint, Setting, Subscriber]
beforeEach(async () => { await Promise.all(models.map((m) => m.init())); await Promise.all(models.map((m) => m.deleteMany())) })

test('settings have defaults, admins change them, and shoppers never see the commission', async () => {
  const admin = await ctx.admin()
  expect((await request(ctx.app).get(`${V}/site`).expect(200)).body.data).toMatchObject({ settings: { feeValley: 10000, freeFrom: 500000 }, banners: [] })
  const body = { announcement: '', supportEmail: 'Help@Shop.test', feeValley: 15000, feeOutside: 25000, freeFrom: 0, commissionRate: 12 }
  await admin.put(`${ADMIN}/settings`).send({ ...body, commissionRate: 60, feeValley: -1 }).expect(422)
  expect((await admin.put(`${ADMIN}/settings`).send(body).expect(200)).body.data).toMatchObject({ commissionRate: 12, supportEmail: 'help@shop.test', subscribers: 0 })
  const { settings } = (await request(ctx.app).get(`${V}/site`)).body.data
  expect(settings).toEqual({ announcement: '', supportEmail: 'help@shop.test', feeValley: 15000, feeOutside: 25000, freeFrom: 0 })
})

test('banners link only inside the website, and switched-off ones are hidden', async () => {
  const admin = await ctx.admin()
  const add = (link) => admin.post(`${ADMIN}/banners`).send({ title: 'Sale', text: 'Now', link })
  for (const bad of ['https://evil.test', '//evil.test', '/\\evil.test', 'javascript:alert(1)']) await add(bad).expect(422)
  const { id } = (await add('/shop?sale=1').expect(201)).body.data
  const seen = async () => (await request(ctx.app).get(`${V}/site`)).body.data.banners.length
  expect(await seen()).toBe(1)
  await admin.patch(`${ADMIN}/banners/${id}`).send({ active: false }).expect(200)
  expect(await seen()).toBe(0)
  await admin.delete(`${ADMIN}/banners/${id}`).expect(200)
  await admin.delete(`${ADMIN}/banners/${id}`).expect(404)
})

test('messages are answered by email and on the account, and stay private', async () => {
  const [admin, one, two] = await Promise.all([ctx.admin(), ctx.signUp({ email: 'one@shop.test' }), ctx.signUp({ email: 'two@shop.test' })])
  await one.agent.post(`${V}/complaints`).send({ subject: 'Late', text: 'Where is it?', from: 'Someone else', email: 'fake@x.test', status: 'resolved' }).expect(201)
  await request(ctx.app).post(`${V}/contact`).send({ from: 'Guest', email: 'guest@x.test', subject: 'Sizes', text: ' Which size fits me? ' }).expect(201)
  const short = await request(ctx.app).post(`${V}/contact`).send({ from: '  ', email: 'nobody', subject: 'Hi', text: 'Question' }).expect(422)
  expect(Object.keys(short.body.error.fields).sort()).toEqual(['email', 'from', 'subject', 'text'])
  await request(ctx.app).get(`${V}/complaints`).expect(401)
  const { data } = (await admin.get(`${ADMIN}/complaints?status=open`).expect(200)).body
  expect(data.map((c) => [c.from, c.email, c.role])).toEqual([['Guest', 'guest@x.test', 'visitor'], ['Sita', 'one@shop.test', 'customer']])

  const answer = (body) => admin.put(`${ADMIN}/complaints/${data[1].id}`).send(body)
  await answer({}).expect(422)
  expect((await answer({ reply: 'Tomorrow.', status: 'resolved' }).expect(200)).body.data).toMatchObject({ status: 'resolved', emailed: true })
  await answer({ reply: 'Tomorrow.', status: 'open' }).expect(200) // the same reply is not sent twice
  expect(ctx.sendEmail).toHaveBeenCalledTimes(1)
  expect(ctx.sendEmail.mock.calls[0][0]).toMatchObject({ to: 'one@shop.test', subject: 'Re: Late' })
  ctx.sendEmail.mockRejectedValueOnce(new Error('offline'))
  expect((await answer({ reply: 'Today.' }).expect(200)).body.data).toMatchObject({ reply: 'Today.', emailed: false })
  expect((await one.agent.get(`${V}/complaints`)).body.data).toMatchObject([{ subject: 'Late', reply: 'Today.' }])
  expect((await two.agent.get(`${V}/complaints`)).body.data).toEqual([])
})

test('newsletter addresses are saved once, and only admins open the admin pages', async () => {
  for (const email of ['a@x.test', 'A@x.test']) await request(ctx.app).post(`${V}/newsletter`).send({ email }).expect(201)
  await request(ctx.app).post(`${V}/newsletter`).send({ email: 'nope' }).expect(422)
  expect(await Subscriber.countDocuments()).toBe(1)
  const { agent } = await ctx.signUp({ email: 'c@shop.test' })
  const paths = ['stats', 'orders', 'refunds', 'payouts', 'complaints', 'settings', 'banners']
  const answers = await Promise.all(paths.flatMap((p) => [agent.get(`${ADMIN}/${p}`), request(ctx.app).get(`${ADMIN}/${p}`)]))
  expect(answers.map((r) => r.status)).toEqual(paths.flatMap(() => [403, 401]))
})
