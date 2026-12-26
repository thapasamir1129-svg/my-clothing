import { AuditLog } from '../models/AuditLog.js'
import mongoose from 'mongoose'
import { Banner } from '../models/Banner.js'
import { Seller } from '../models/Seller.js'
import { Setting } from '../models/Setting.js'
import { Subscriber } from '../models/Subscriber.js'
import { ApiError } from '../utils/ApiError.js'

export const getSettings = async () => (await Setting.findOne({ key: 'site' })) || new Setting()

const toPublic = ({ announcement, supportEmail, feeValley, feeOutside, freeFrom }) => ({ announcement, supportEmail, feeValley, feeOutside, freeFrom })
const toBanner = ({ id, title, text, link, active }) => ({ id, title, text, link, active })

// What every visitor needs. The commission rate is not public.
export async function getSite({ providers = {}, qrEnabled = false } = {}) {
  const [settings, banners, qr] = await Promise.all([
    getSettings(), Banner.find({ active: true }).sort({ createdAt: 1 }),
    qrEnabled && Seller.exists({ status: 'approved', suspended: false, 'qr.image': mongoose.trusted({ $ne: null }) }),
  ])
  return { settings: toPublic(settings), banners: banners.map(toBanner), qrEnabled, paymentMethods: ['cod', ...(qr ? ['qr'] : []), ...Object.keys(providers)] }
}

export async function getAdminSettings() {
  const [settings, subscribers] = await Promise.all([getSettings(), Subscriber.countDocuments()])
  return { ...toPublic(settings), commissionRate: settings.commissionRate, subscribers }
}

export async function saveSettings(adminId, changes) {
  const saved = await Setting.findOneAndUpdate({ key: 'site' }, changes, { upsert: true, setDefaultsOnInsert: true, runValidators: true, returnDocument: 'after' })
  await AuditLog.create({ admin: adminId, action: 'settings.saved', target: saved._id })
  return getAdminSettings()
}

export const listBanners = async () => (await Banner.find().sort({ createdAt: 1 })).map(toBanner)
export async function addBanner(adminId, banner) {
  const saved = await Banner.create(banner)
  await AuditLog.create({ admin: adminId, action: 'banner.added', target: saved._id })
  return toBanner(saved)
}
export async function changeBanner(adminId, id, changes) {
  const saved = await Banner.findByIdAndUpdate(id, changes, { returnDocument: 'after', runValidators: true })
  if (!saved) throw new ApiError(404, 'NOT_FOUND', 'That banner was not found.')
  await AuditLog.create({ admin: adminId, action: 'banner.changed', target: saved._id })
  return toBanner(saved)
}
export async function removeBanner(adminId, id) {
  if (!(await Banner.findByIdAndDelete(id))) throw new ApiError(404, 'NOT_FOUND', 'That banner was not found.')
  await AuditLog.create({ admin: adminId, action: 'banner.deleted', target: id })
}

// Subscribing twice is fine, and the answer never tells whether an address was already there.
export const subscribe = (email) => Subscriber.updateOne({ email }, { email }, { upsert: true })
