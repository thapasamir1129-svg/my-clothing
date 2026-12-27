import { expect, test, vi } from 'vitest'
import { checkoutKey, forgetCheckoutKey } from './checkoutKey.js'

test('the same bag keeps its key until the order is confirmed, also after a reload', async () => {
  const saved = {}
  vi.stubGlobal('sessionStorage', { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v }, removeItem: (k) => { delete saved[k] } })
  const bag = [{ variant: 'a', qty: 1 }, { variant: 'b', qty: 2 }]
  const key = checkoutKey(undefined, bag)
  expect(checkoutKey(undefined, [...bag].reverse())).toBe(key)
  vi.resetModules()
  const reloaded = await import('./checkoutKey.js')
  expect(reloaded.checkoutKey(undefined, bag)).toBe(key)
  expect(checkoutKey('user-1', bag)).not.toBe(key)
  const other = checkoutKey(undefined, [{ variant: 'a', qty: 3 }])
  forgetCheckoutKey()
  expect(checkoutKey(undefined, [{ variant: 'a', qty: 3 }])).not.toBe(other)
})
