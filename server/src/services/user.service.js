import mongoose from 'mongoose'
import { AuditLog } from '../models/AuditLog.js'
import { Seller } from '../models/Seller.js'
import { User } from '../models/User.js'
import { ApiError } from '../utils/ApiError.js'
import { customerTotals } from './stats.service.js'
import { endAllSessions } from './session.service.js'

export async function listUsers({ role, page, limit }) {
  const filter = { role }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ])
  const bought = role === 'customer' ? await customerTotals(users.map((u) => u._id)) : null
  return { data: users.map((u) => ({ ...u.toPublic(), ...(bought && (bought.get(u.id) || { orders: 0, spent: 0 })) })), page, totalPages: Math.max(1, Math.ceil(total / limit)), total }
}

export async function setUserStatus(adminId, userId, status) {
  const user = await User.findOneAndUpdate({ _id: userId, role: mongoose.trusted({ $ne: 'admin' }) }, { status }, { returnDocument: 'after' })
  if (!user) throw new ApiError(404, 'NOT_FOUND', 'No customer or seller account was found.')
  await Seller.updateOne({ user: user._id }, { suspended: status === 'suspended' }) // hides or shows their products
  if (status === 'suspended') await endAllSessions(user._id)
  await AuditLog.create({ admin: adminId, action: `user.${status}`, target: user._id })
  return user
}
