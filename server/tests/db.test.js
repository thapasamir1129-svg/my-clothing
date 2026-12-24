import mongoose from 'mongoose'
import request from 'supertest'
import { expect, test } from 'vitest'
import { createApp } from '../src/app.js'
import { toApiError } from '../src/middleware/errors.js'
import { ORIGIN, useTestDb } from './helpers.js'

useTestDb()
const Item = mongoose.model('TestItem', new mongoose.Schema({ sku: { type: String, unique: true, required: [true, 'Enter a SKU.'] }, stock: Number }))
const caught = (promise) => promise.then(() => { throw new Error('expected a failure') }, toApiError)

test('health reports a working database', async () => {
  const res = await request(createApp({ clientOrigins: [ORIGIN] })).get('/api/v1/health').expect(200)
  expect(res.body.data).toEqual({ status: 'ok', database: 'connected' })
})

test('a failed transaction changes nothing', async () => {
  await Item.create({ sku: 'A', stock: 5 })
  await expect(mongoose.connection.transaction(async (session) => {
    await Item.updateOne({ sku: 'A' }, { $inc: { stock: -1 } }, { session })
    throw new Error('second item is out of stock')
  })).rejects.toThrow('out of stock')
  expect((await Item.findOne({ sku: 'A' })).stock).toBe(5)
})

test('database errors become clear messages', async () => {
  await Item.init()
  await Item.create({ sku: 'B' })
  expect(await caught(Item.create({ sku: 'B' }))).toMatchObject({ status: 409, fields: { sku: 'This is already used.' } })
  expect(await caught(Item.create({}))).toMatchObject({ status: 422, fields: { sku: 'Enter a SKU.' } })
  expect(await caught(Item.findById('not-an-id'))).toMatchObject({ status: 400, code: 'BAD_VALUE' })
})

test('query operators sent by a user do not match records', async () => {
  await Item.create({ sku: 'C' })
  const error = await caught(Item.findOne({ sku: { $ne: '' } }))
  expect(error.status).toBe(400)
})
