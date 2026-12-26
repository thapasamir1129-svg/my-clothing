import { AuditLog } from '../models/AuditLog.js'
import { Seller } from '../models/Seller.js'
import { tell, tellAdmins } from './notification.service.js'
import { ApiError } from '../utils/ApiError.js'

const last4 = ({ account, ...bank }) => ({ ...bank, ...(account && { accountLast4: account.slice(-4) }) }) // the full number is never stored

export async function applyForShop(userId, { bank, ...details }) {
  if (await Seller.exists({ user: userId })) throw new ApiError(409, 'ALREADY_APPLIED', 'You already have a seller application.')
  const shop = await Seller.create({ ...details, user: userId, bank: last4(bank) })
  await tellAdmins(`${shop.shopName} applied to sell.`, '/admin/applications')
  return shop
}

export const findShop = (userId) => Seller.findOne({ user: userId })

export async function updateShop(shop, { bank, ...details }) {
  shop.set(details)
  if (bank) shop.bank = { ...shop.toPrivate().bank, ...last4(bank) }
  return shop.save()
}

export async function resubmitShop(shop, details) {
  if (shop.status !== 'rejected') throw new ApiError(409, 'NOT_REJECTED', 'Only a rejected application can be sent again.')
  shop.set({ ...details, status: 'pending', note: '' })
  return shop.save()
}

export const listShops = () => Seller.find().sort({ createdAt: -1, _id: -1 }).populate('user')

export const listOpenShops = () => Seller.find({ status: 'approved', suspended: false }).sort({ shopName: 1 })

export async function reviewShop(adminId, id, { status, note }) {
  const shop = await Seller.findByIdAndUpdate(id, { status, note: status === 'rejected' ? note : '' }, { returnDocument: 'after' }).populate('user')
  if (!shop) throw new ApiError(404, 'NOT_FOUND', 'That shop was not found.')
  await AuditLog.create({ admin: adminId, action: `seller.${status}`, target: shop._id })
  await tell(shop.user?._id, status === 'approved' ? 'Your shop is approved. You can start selling.' : `Your application was rejected. ${note}`, '/seller')
  return shop
}
