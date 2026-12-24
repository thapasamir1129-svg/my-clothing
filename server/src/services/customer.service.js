import mongoose from 'mongoose'
import { Address } from '../models/Address.js'
import { Wishlist } from '../models/Wishlist.js'
import { ApiError } from '../utils/ApiError.js'
import { listedProducts } from './search.service.js'

const MAX_ADDRESSES = 10
const MAX_SAVED = 100 // as many as one product request can load

export async function getWishlist(userId) {
  const list = await Wishlist.findOne({ user: userId }).lean()
  return (await listedProducts(list?.products || [])).map((p) => p.id)
}

export async function addWish(userId, product) {
  if (!(await listedProducts([product])).length) throw new ApiError(404, 'NOT_FOUND', 'This product is no longer available.')
  const _id = new mongoose.Types.ObjectId(product)
  // Newest first, never twice, and only the latest ones are kept.
  await Wishlist.updateOne({ user: userId }, { $pull: { products: _id } }, { upsert: true })
  await Wishlist.updateOne({ user: userId }, { $push: { products: { $each: [_id], $position: 0, $slice: MAX_SAVED } } })
  return getWishlist(userId)
}

export async function removeWish(userId, product) {
  await Wishlist.updateOne({ user: userId }, { $pull: { products: product } })
  return getWishlist(userId)
}

const missing = () => new ApiError(404, 'NOT_FOUND', 'That address was not found.')
export const listAddresses = async (userId) => (await Address.find({ user: userId }).sort({ _id: 1 })).map((a) => a.toPublic())

export async function addAddress(userId, details) {
  if (await Address.countDocuments({ user: userId }) >= MAX_ADDRESSES) throw new ApiError(409, 'TOO_MANY', `You can save up to ${MAX_ADDRESSES} addresses.`)
  await Address.create({ ...details, user: userId })
  return listAddresses(userId)
}

export async function updateAddress(userId, id, details) {
  if (!(await Address.findOneAndUpdate({ _id: id, user: userId }, details))) throw missing()
  return listAddresses(userId)
}

export async function removeAddress(userId, id) {
  if (!(await Address.findOneAndDelete({ _id: id, user: userId }))) throw missing()
  return listAddresses(userId)
}
