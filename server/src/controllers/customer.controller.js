import * as carts from '../services/cart.service.js'
import * as customer from '../services/customer.service.js'

// Each address below answers with the whole updated list, so the website never has to guess the result.
const answer = (work, status = 200) => async (req, res) => res.status(status).json({ data: await work(req.user._id, req.valid || {}) })

export const getCart = answer((user) => carts.getCart(user))
export const postItem = answer((user, { body }) => carts.addItem(user, body), 201)
export const putItem = answer((user, { params, body }) => carts.setQty(user, params.variant, body.qty))
export const mergeCart = answer((user, { body }) => carts.mergeCart(user, body.items))
export const deleteCart = answer(async (user) => { await carts.clearCart(user); return [] })

export const getWishlist = answer((user) => customer.getWishlist(user))
export const putWish = answer((user, { params }) => customer.addWish(user, params.product))
export const deleteWish = answer((user, { params }) => customer.removeWish(user, params.product))

export const getAddresses = answer((user) => customer.listAddresses(user))
export const postAddress = answer((user, { body }) => customer.addAddress(user, body), 201)
export const putAddress = answer((user, { params, body }) => customer.updateAddress(user, params.id, body))
export const deleteAddress = answer((user, { params }) => customer.removeAddress(user, params.id))
