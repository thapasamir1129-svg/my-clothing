import { beforeEach, expect, test, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import { api } from '../../api/client.js'
import auth, { userSet } from '../auth/authSlice.js'
import { toProduct } from '../catalog/catalogSlice.js'
import { readBag, writeBag } from './browserBag.js'
import shopping, { addToBag, loadShopping, setBagQty } from './shoppingSlice.js'

const tee = {
  id: 'p1', seller: { id: 's' }, price: 100, discountPrice: null, stock: 3, images: [], createdAt: '2026-12-24T10:00:00Z',
  variants: [{ id: 'v1', color: 'Black', size: 'M', stock: 3 }, { id: 'v2', color: 'White', size: 'M', stock: 0 }],
}
let store
beforeEach(() => {
  const saved = {}
  vi.stubGlobal('localStorage', { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v } })
  vi.restoreAllMocks()
  vi.spyOn(api, 'get').mockImplementation(async (path) => ({ data: path === '/products' ? [tee] : [] }))
  store = configureStore({ reducer: { auth, shopping } })
})
const bag = () => store.getState().shopping.lines.map((l) => [l.variant, l.qty])

test('a guest bag is kept in the browser and checks stock', async () => {
  await store.dispatch(addToBag(toProduct(tee), 'v1', 2))
  await expect(store.dispatch(addToBag(toProduct(tee), 'v1', 2))).rejects.toThrow('Only 3 in stock')
  await expect(store.dispatch(addToBag(toProduct(tee), 'v2', 1))).rejects.toThrow('sold out')
  expect(readBag()).toEqual([{ product: 'p1', variant: 'v1', qty: 2 }])
  await store.dispatch(setBagQty({ variant: 'v1' }, 0))
  expect(bag()).toEqual([])
})

test('saved items that are no longer sold are left out', async () => {
  writeBag([{ product: 'p1', variant: 'v1', qty: 2 }, { product: 'p1', variant: 'old-size', qty: 1 }, { product: 'gone', variant: 'v9', qty: 1 }])
  await store.dispatch(loadShopping())
  expect(bag()).toEqual([['v1', 2]])
})

test('logging in sends the guest bag once, and keeps it if that fails', async () => {
  await store.dispatch(addToBag(toProduct(tee), 'v1', 2))
  const post = vi.spyOn(api, 'post').mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ data: [{ variant: 'v1', qty: 3, product: tee }] })
  store.dispatch(userSet({ id: 'u1', role: 'customer' }))
  await expect(store.dispatch(loadShopping())).rejects.toThrow('offline')
  expect(readBag()).toHaveLength(1)
  await Promise.all([store.dispatch(loadShopping()), store.dispatch(loadShopping())])
  expect(post).toHaveBeenCalledTimes(2)
  expect(post).toHaveBeenLastCalledWith('/cart/merge', { items: [{ product: 'p1', variant: 'v1', qty: 2 }] })
  expect(bag()).toEqual([['v1', 3]])
  expect(readBag()).toEqual([])
})
