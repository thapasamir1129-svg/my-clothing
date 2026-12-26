import mongoose from 'mongoose'
import { STOPPED, TIME_ZONE } from '../config/orders.js'
import { AuditLog } from '../models/AuditLog.js'
import { Commission } from '../models/Commission.js'
import { Payout } from '../models/Payout.js'
import { SubOrder } from '../models/SubOrder.js'
import { ApiError } from '../utils/ApiError.js'
import { tellAdmins, tellSeller } from './notification.service.js'
import { getSettings } from './site.service.js'

const { trusted } = mongoose
const OPEN = { $nin: ['held', 'reversed'] }

export const SALE = { $subtract: ['$subtotal', '$shopDiscount'] }

// The sales figures of one shop, or of all of them. Orders still waiting for the seller's answer are not sales yet.
// more: extra groupings of the same sales, by name.
export async function salesReport(match, more = {}) {
  const sales = [{ $match: { status: { $nin: ['pending', 'returned', ...STOPPED] } } }]
  const units = (key) => [...sales, { $unwind: '$items' }, { $group: { _id: key, name: { $first: '$items.name' }, units: { $sum: '$items.qty' }, sales: { $sum: { $multiply: ['$items.price', '$items.qty'] } } } }]
  const [found] = await SubOrder.aggregate([{ $match: match }, { $facet: {
    ...Object.fromEntries(Object.entries(more).map(([name, steps]) => [name, [...sales, ...steps]])),
    statuses: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
    delivered: [{ $match: { status: 'delivered' } }, { $group: { _id: null, sales: { $sum: SALE }, net: { $sum: '$net' }, commission: { $sum: '$commission' } } }],
    months: [...sales, { $group: { _id: { $dateToString: { date: '$createdAt', format: '%Y-%m', timezone: TIME_ZONE } }, orders: { $sum: 1 }, sales: { $sum: SALE }, commission: { $sum: '$commission' }, net: { $sum: '$net' } } }, { $sort: { _id: 1 } }],
    categories: [...units('$items.category'), { $sort: { sales: -1, _id: 1 } }],
    top: [...units('$items.product'), { $sort: { units: -1, sales: -1, _id: 1 } }, { $limit: 6 }],
  } }])
  return {
    ...Object.fromEntries(Object.keys(more).map((name) => [name, found[name]])),
    statuses: Object.fromEntries(found.statuses.map((s) => [s._id, s.count])),
    delivered: { sales: found.delivered[0]?.sales || 0, net: found.delivered[0]?.net || 0, commission: found.delivered[0]?.commission || 0 },
    months: found.months.map(({ _id, ...m }) => ({ month: _id, ...m })),
    categories: found.categories.map((c) => ({ name: c._id, sales: c.sales })),
    top: found.top.map((p) => ({ id: p._id, name: p.name, units: p.units })),
  }
}

export async function getStats(shop) {
  const [report, settings] = await Promise.all([salesReport({ seller: shop._id }), getSettings()])
  return { ...report, commissionRate: shop.commissionRate ?? settings.commissionRate }
}

const toPayout = (p) => ({ id: p.id, amount: p.amount, orders: p.orders, status: p.status, reference: p.reference, note: p.note, createdAt: p.createdAt })

export async function getEarnings(seller, now = new Date()) {
  const when = (test) => ({ $sum: { $cond: [test, '$net', 0] } })
  const free = { $eq: ['$payout', null] }
  const locked = { $or: [{ $gt: ['$availableAt', now] }, { $eq: ['$state', 'held'] }] } // also while a return is being looked at
  const [[sums], payouts] = await Promise.all([
    Commission.aggregate([{ $match: { seller, state: { $ne: 'reversed' } } }, { $group: {
      _id: null, earned: { $sum: { $add: ['$net', { $ifNull: ['$direct', 0] }] } }, available: when({ $and: [free, { $not: [locked] }] }), waiting: when({ $and: [free, locked] }),
    } }]),
    Payout.find({ seller }).sort({ createdAt: -1 }).limit(100),
  ])
  return {
    earned: sums?.earned || 0, available: sums?.available || 0, waiting: sums?.waiting || 0,
    paid: payouts.filter((p) => p.status === 'paid').reduce((sum, p) => sum + p.amount, 0),
    payouts: payouts.map(toPayout),
  }
}

// Asks for everything that is unlocked. Each sale is tied to the payout, so asking twice cannot pay it twice.
export async function requestPayout(shop, now = new Date()) {
  const { accountLast4, esewa, khalti } = shop.bank || {}
  if (!accountLast4 && !esewa && !khalti) throw new ApiError(409, 'NO_BANK', 'Save your payout details first.')
  await mongoose.connection.transaction(async (session) => {
    const _id = new mongoose.Types.ObjectId()
    await Commission.updateMany({ seller: shop._id, payout: null, state: trusted(OPEN), availableAt: trusted({ $lte: now }) }, { payout: _id }, { session })
    const covered = await Commission.find({ payout: _id }).select('net').session(session).lean()
    const amount = covered.reduce((sum, c) => sum + c.net, 0)
    if (amount <= 0) throw new ApiError(409, 'NOTHING_TO_PAY', 'You have no balance to withdraw yet.')
    await Payout.create([{ _id, seller: shop._id, amount, orders: covered.length }], { session })
  })
  await tellAdmins(`${shop.shopName} asked for a payout.`, '/admin/payments')
  return getEarnings(shop._id, now)
}

const toAdminPayout = (p) => {
  const { shopName, bank } = p.seller?.toPrivate() || { shopName: 'Removed shop', bank: {} }
  return { ...toPayout(p), shop: shopName, bank }
}

export async function listPayouts({ status, page, limit }) {
  const filter = status ? { status } : {}
  const [found, total] = await Promise.all([Payout.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate('seller'), Payout.countDocuments(filter)])
  return { data: found.map(toAdminPayout), page, totalPages: Math.max(1, Math.ceil(total / limit)), total }
}

// Records a transfer the admin has made, or turns the request down. Turning it down gives the seller their balance back.
export async function settlePayout(adminId, id, { status, reference = '', note = '' }) {
  await mongoose.connection.transaction(async (session) => {
    const payout = await Payout.findOneAndUpdate({ _id: id, status: 'requested' }, { status, reference, note }, { session, returnDocument: 'after' })
    if (!payout) throw new ApiError(409, 'ALREADY_SETTLED', 'This payout was not found, or it was already settled.')
    if (status === 'rejected') await Commission.updateMany({ payout: payout._id }, { payout: null }, { session })
    await AuditLog.create([{ admin: adminId, action: `payout.${status}`, target: payout._id }], { session })
  })
  const payout = await Payout.findById(id).populate('seller')
  await tellSeller(payout.seller?._id, status === 'paid' ? `Your payout was sent. Reference: ${reference}` : `Your payout request was rejected. ${note}`, '/seller/payout')
  return toAdminPayout(payout)
}
