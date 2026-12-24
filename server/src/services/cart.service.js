import { Cart } from '../models/Cart.js'
import { ApiError } from '../utils/ApiError.js'
import { listedProducts } from './search.service.js'

const MAX_LINES = 50
const find = (cart, variant) => cart.items.find((i) => String(i.variant) === variant)
const notEnough = (stock) => new ApiError(409, 'OUT_OF_STOCK', stock ? `Only ${stock} in stock in this colour and size.` : 'This colour and size is sold out.')

const load = async (ids) => new Map((await listedProducts(ids)).map((p) => [p.id, p]))
const stockOf = (products, product, variant) => products.get(String(product))?.variants.find((v) => v.id === variant)?.stock

// Joins each line with its current product. Lines that can no longer be bought are left out.
const view = (cart, products) => cart.items.flatMap(({ product, variant, qty }) =>
  (stockOf(products, product, String(variant)) == null ? [] : [{ variant: String(variant), qty, product: products.get(String(product)) }]))

export async function getCart(userId) {
  const cart = await Cart.findOne({ user: userId })
  return cart ? view(cart, await load(cart.items.map((i) => i.product))) : []
}

// Two quick clicks can change the same bag at once. The second save is refused, so read again and retry.
async function change(userId, edit, extra = []) {
  for (let tries = 1; ; tries++) {
    const cart = await Cart.findOne({ user: userId }) || new Cart({ user: userId })
    const products = await load([...cart.items.map((i) => i.product), ...extra])
    edit(cart, products)
    if (cart.items.length > MAX_LINES) throw new ApiError(409, 'BAG_FULL', `A bag can hold up to ${MAX_LINES} different items.`)
    try {
      await cart.save()
      return view(cart, products)
    } catch (error) {
      if (tries >= 5 || (error.name !== 'VersionError' && error.code !== 11000)) throw error
    }
  }
}

export const addItem = (userId, { product, variant, qty }) => change(userId, (cart, products) => {
  const stock = stockOf(products, product, variant)
  if (stock == null) throw new ApiError(404, 'NOT_FOUND', 'This product is no longer available.')
  const line = find(cart, variant)
  const total = (line?.qty || 0) + qty
  if (total > stock) throw notEnough(stock)
  if (line) line.qty = total
  else cart.items.push({ product, variant, qty })
}, [product])

export const setQty = (userId, variant, qty) => change(userId, (cart, products) => {
  const line = find(cart, variant)
  if (!qty) { cart.items = cart.items.filter((i) => i !== line); return }
  const stock = line && stockOf(products, line.product, variant)
  if (stock == null) throw new ApiError(404, 'NOT_FOUND', 'That item is no longer in your bag.')
  if (qty > line.qty && qty > stock) throw notEnough(stock) // lowering the number is always allowed
  line.qty = qty
})

// Adds a guest's bag after login. Keeps the larger number instead of adding them up, so sending it twice does no harm.
export const mergeCart = (userId, items) => change(userId, (cart, products) => {
  for (const { product, variant, qty } of items) {
    const stock = stockOf(products, product, variant)
    if (!stock) continue
    const line = find(cart, variant)
    if (line) line.qty = Math.max(line.qty, Math.min(qty, stock))
    else if (cart.items.length < MAX_LINES) cart.items.push({ product, variant, qty: Math.min(qty, stock) })
  }
}, items.map((i) => i.product))

export const clearCart = (userId) => Cart.deleteOne({ user: userId })
