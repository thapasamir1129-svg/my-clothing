import { createSlice } from '@reduxjs/toolkit'
import { api } from '../../api/client.js'
import { toProduct } from '../catalog/catalogSlice.js'
import { matchItems, readBag, writeBag } from './browserBag.js'

// The shopper's bag, wishlist and addresses. Customers keep them on the server. Guests have only a bag, in the browser.
const shoppingSlice = createSlice({
  name: 'shopping',
  initialState: { owner: null, error: null, lines: [], wishlist: [], addresses: [] },
  reducers: {
    changed: (state, { payload }) => { Object.assign(state, payload) },
  },
})
export const { changed } = shoppingSlice.actions
export default shoppingSlice.reducer

const BROWSER = 'browser'
export const ownerOf = ({ auth }) => (auth.user?.role === 'customer' ? auth.user.id : BROWSER)

export function toLine({ variant, qty, product }) {
  const { color, size } = product.variants.find((v) => v.id === variant)
  return { variant, productId: product.id, color, size, qty, product: toProduct(product) }
}

async function guestLines() {
  const items = readBag()
  if (!items.length) return []
  const { data } = await api.get('/products', { params: { ids: [...new Set(items.map((i) => i.product))].join(), limit: 100 } })
  return matchItems(items, data)
}
const saveGuest = (lines) => writeBag(lines.map(({ productId, variant, qty }) => ({ product: productId, variant, qty })))

async function load(owner) {
  const guest = await guestLines()
  if (owner === BROWSER) return { lines: guest.map(toLine), wishlist: [], addresses: [] }
  const items = guest.map(({ variant, qty, product }) => ({ product: product.id, variant, qty }))
  const [cart, wishlist, addresses] = await Promise.all([
    items.length ? api.post('/cart/merge', { items }) : api.get('/cart'), api.get('/wishlist'), api.get('/addresses'),
  ])
  writeBag([]) // now on the account
  return { lines: cart.data.map(toLine), wishlist: wishlist.data, addresses: addresses.data }
}

let active = null // loading twice for the same person shares one request
export const loadShopping = () => (dispatch, getState) => {
  const owner = ownerOf(getState())
  if (active?.owner !== owner) {
    const mine = { owner }
    active = mine
    dispatch(changed({ error: null }))
    mine.done = load(owner).then(
      (data) => { if (ownerOf(getState()) === owner) dispatch(changed({ owner, ...data })) },
      (error) => {
        if (ownerOf(getState()) === owner) dispatch(changed({ owner: null, error: error.message, lines: [], wishlist: [], addresses: [] }))
        throw error
      },
    ).finally(() => { if (active === mine) active = null })
  }
  return active.done
}

// Changes wait until the saved bag is loaded, so it is never overwritten by an empty one.
const change = (forCustomer, forGuest) => async (dispatch, getState) => {
  const owner = ownerOf(getState())
  if (getState().shopping.owner !== owner) await dispatch(loadShopping())
  if (owner === BROWSER) {
    const lines = forGuest(getState().shopping.lines)
    saveGuest(lines)
    dispatch(changed({ lines }))
  } else {
    const result = await forCustomer()
    if (ownerOf(getState()) === owner) dispatch(changed(result))
  }
}
const linesFrom = async (request) => ({ lines: (await request).data.map(toLine) })
const stockIn = (product, variant) => product.variants.find((v) => v.id === variant).stock

export const addToBag = (product, variant, qty) => change(
  () => linesFrom(api.post('/cart/items', { product: product.id, variant, qty })),
  (lines) => {
    const found = lines.find((l) => l.variant === variant)
    const total = (found?.qty || 0) + qty
    const stock = stockIn(product, variant)
    if (total > stock) throw new Error(stock ? `Only ${stock} in stock in this colour and size.` : 'This colour and size is sold out.')
    if (found) return lines.map((l) => (l === found ? { ...l, qty: total } : l))
    const { color, size } = product.variants.find((v) => v.id === variant)
    return [...lines, { variant, productId: product.id, color, size, qty, product }]
  },
)

export const setBagQty = (line, qty) => change(
  () => linesFrom(api.put(`/cart/items/${line.variant}`, { qty })),
  (lines) => (qty ? lines.map((l) => (l.variant === line.variant ? { ...l, qty } : l)) : lines.filter((l) => l.variant !== line.variant)),
)

export const clearBag = () => change(() => linesFrom(api.delete('/cart')), () => [])

const save = (key, request) => async (dispatch) => { dispatch(changed({ [key]: (await request()).data })) }
export const setWish = (id, on) => save('wishlist', () => (on ? api.put(`/wishlist/${id}`) : api.delete(`/wishlist/${id}`)))
export const saveAddress = (id, values) => save('addresses', () => (id ? api.put(`/addresses/${id}`, values) : api.post('/addresses', values)))
export const removeAddress = (id) => save('addresses', () => api.delete(`/addresses/${id}`))
