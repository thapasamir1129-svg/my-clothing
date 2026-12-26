import mongoose from 'mongoose'
import { Notification } from '../models/Notification.js'
import { Product } from '../models/Product.js'
import { Seller } from '../models/Seller.js'
import { User } from '../models/User.js'
import { Waitlist } from '../models/Waitlist.js'

const { trusted } = mongoose

// Notifications and emails are extras. If one fails, the order or change it is about still stands.
export async function quietly(work) {
  try { await work() } catch (error) { console.error('Notification failed:', error.message) }
}

export const tell = (user, text, link = '') => (user ? quietly(() => Notification.create({ user, text, link })) : undefined)
export const tellSeller = (seller, text, link) => quietly(async () => {
  const shop = await Seller.findById(seller).select('user').lean()
  if (shop) await Notification.create({ user: shop.user, text, link })
})
export const tellAdmins = (text, link) => quietly(async () => {
  const admins = await User.find({ role: 'admin' }).select('_id').lean()
  await Notification.insertMany(admins.map(({ _id }) => ({ user: _id, text, link })))
})

// Tells waiting customers about products that can be bought again.
export const tellWaiting = (products) => quietly(async () => {
  const waiting = await Waitlist.find({ product: trusted({ $in: products }) }).lean()
  if (!waiting.length) return
  const found = await Product.find({ _id: trusted({ $in: waiting.map((w) => w.product) }), stock: trusted({ $gt: 0 }), hidden: false }).select('name slug').lean()
  for (const { _id, name, slug } of found) {
    for (const w of waiting.filter((x) => x.product.equals(_id))) {
      // Deleting first means two updates at once cannot tell the same person twice.
      if ((await Waitlist.deleteOne({ _id: w._id })).deletedCount) await Notification.create({ user: w.user, text: `${name} is back in stock.`, link: `/product/${slug}` })
    }
  }
})

const toView = ({ id, text, link, read, createdAt }) => ({ id, text, link, read, createdAt })
export const countUnread = (user) => Notification.countDocuments({ user, read: false })
export async function listNotifications(user) {
  return (await Notification.find({ user }).sort({ createdAt: -1, _id: -1 }).limit(50)).map(toView)
}
export const markRead = (user) => Notification.updateMany({ user, read: false }, { read: true })
