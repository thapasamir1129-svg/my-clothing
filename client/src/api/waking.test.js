import { AxiosError } from 'axios'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api } from './client.js'
import { GIVE_UP_MS, isWaking, startOver } from './waking.js'

let up, calls
beforeEach(() => {
  vi.useFakeTimers()
  startOver()
  up = false; calls = []
  api.defaults.adapter = async (config) => {
    calls.push(config.method)
    if (up) return { status: 200, data: { data: 'shop' }, config, headers: {} }
    throw new AxiosError('failed', undefined, config, null, { status: 502, data: '<html>', config, headers: {} })
  }
})
afterEach(() => vi.useRealTimers())

test('reading is tried again until the server is awake', async () => {
  const answer = api.get('/site')
  await vi.advanceTimersByTimeAsync(40_000)
  expect([isWaking(), calls.length > 5]).toEqual([true, true])
  up = true
  await vi.advanceTimersByTimeAsync(3000)
  expect((await answer).data).toBe('shop')
  expect(isWaking()).toBe(false)
})

test('gives up after about 90 seconds, and the next request does not wait all over again', async () => {
  const begun = Date.now()
  const failed = api.get('/site').catch((e) => [e.status, Date.now() - begun])
  await vi.advanceTimersByTimeAsync(GIVE_UP_MS + 5000)
  const [status, took] = await failed
  expect(status).toBe(502)
  expect(took).toBeGreaterThan(80_000)
  expect(took).toBeLessThanOrEqual(GIVE_UP_MS)
  calls = []
  await expect(api.get('/categories')).rejects.toMatchObject({ status: 502 })
  expect([calls.length, isWaking()]).toEqual([1, false])
})

test('placing an order is sent once, however the server fails', async () => {
  const failed = expect(api.post('/orders/guest', {})).rejects.toMatchObject({ status: 502 })
  await vi.advanceTimersByTimeAsync(GIVE_UP_MS)
  await failed
  expect(calls).toEqual(['post'])
})

test('a slow answer shows the message, and a real refusal is not tried again', async () => {
  api.defaults.adapter = async (config) => {
    calls.push(config.method)
    await new Promise((resolve) => setTimeout(resolve, 10_000))
    throw new AxiosError('failed', undefined, config, null, { status: 404, data: { error: { code: 'NOT_FOUND', message: 'No.' } }, config, headers: {} })
  }
  const failed = expect(api.get('/x')).rejects.toMatchObject({ code: 'NOT_FOUND' })
  await vi.advanceTimersByTimeAsync(7000)
  expect(isWaking()).toBe(true)
  await vi.advanceTimersByTimeAsync(4000)
  await failed
  expect([calls.length, isWaking()]).toEqual([1, false])
})
