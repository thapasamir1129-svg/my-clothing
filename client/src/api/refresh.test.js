import { beforeEach, expect, test, vi } from 'vitest'
import { AxiosError } from 'axios'
import { api, whenSessionEnds } from './client.js'

// A small stand-in for the server.
let signedIn, canRefresh, calls
const ended = vi.fn()
const reply = (config, status, data) => {
  const response = { status, data, config, headers: {} }
  if (status < 400) return response
  throw new AxiosError('failed', undefined, config, null, response)
}
beforeEach(() => {
  signedIn = false; canRefresh = true; calls = []; ended.mockClear(); whenSessionEnds(ended)
  api.defaults.adapter = async (config) => {
    calls.push(config.url)
    await Promise.resolve()
    if (config.url === '/auth/refresh') {
      if (!canRefresh) return reply(config, 401, { error: { code: 'SESSION_ENDED', message: 'Ended' } })
      signedIn = true
      return reply(config, 200, { data: {} })
    }
    return signedIn ? reply(config, 200, { data: config.url }) : reply(config, 401, { error: { code: 'NOT_SIGNED_IN', message: 'Log in to continue.' } })
  }
})

test('requests that fail together renew the login once, then succeed', async () => {
  const results = await Promise.all([api.get('/a'), api.get('/b')])
  expect(results.map((r) => r.data)).toEqual(['/a', '/b'])
  expect(calls.filter((u) => u === '/auth/refresh')).toHaveLength(1)
})

test('an ended session reports it and does not loop', async () => {
  canRefresh = false
  await expect(api.get('/a')).rejects.toMatchObject({ code: 'NOT_SIGNED_IN' })
  expect(ended).toHaveBeenCalledOnce()
  expect(calls).toEqual(['/a', '/auth/refresh'])
})
