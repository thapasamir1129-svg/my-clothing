import mongoose from 'mongoose'
import { COMMISSION_RATE, STOPPED, TIME_ZONE } from '../config/orders.js'
import { Commission } from '../models/Commission.js'
import { Payout } from '../models/Payout.js'
import { SubOrder } from '../models/SubOrder.js'
import { ApiError } from '../utils/ApiError.js'

const { trusted } = mongoose

// Everything the overview, charts and revenue report need. Orders still waiting for the seller's answer are not sales yet.
export async function getStats(shop) {
  const sale = { $subtract: ['$subtotal', '$shopDiscount'] }
  const sales = [{ $match: { status: { $nin: ['pending', ...STOPPED] } } }]
  const units = (key) => [...sales, { $unwind: '$items' }, { $group: { _id: key, name: { $first: '$items.name' }, units: { $sum: '$items.qty' }, sales: { $sum: { $multiply: ['$items.price', '$items.qty'] } } } }]
  const [found] = await SubOrder.aggregate([{ $match: { seller: shop._id } }, { $facet: {
    statuses: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
    delivered: [{ $match: { status: 'delivered' } }, { $group: { _id: null, sales: { $sum: sale }, net: { $sum: '$net' } } }],
    months: [...sales, { $group: { _id: { $dateToString: { date: '$createdAt', format: '%Y-%m', timezone: TIME_ZONE } }, orders: { $sum: 1 }, sales: { $sum: sale }, commission: { $sum: '$commission' }, net: { $sum: '$net' } } }, { $sort: { _id: 1 } }],
    categories: [...units('$items.category'), { $sort: { sales: -1, _id: 1 } }],
    top: [...units('$items.product'), { $sort: { units: -1, sales: -1, _id: 1 } }, { $limit: 6 }],
  } }])
  return {
    statuses: Object.fromEntries(found.statuses.map((s) => [s._id, s.count])),
    delivered: { sales: found.delivered[0]?.sales || 0, net: found.delivered[0]?.net || 0 },
    months: found.months.map(({ _id, ...m }) => ({ month: _id, ...m })),
    categories: found.categories.map((c) => ({ name: c._id, sales: c.sales })),
    top: found.top.map((p) => ({ id: p._id, name: p.name, units: p.units })),
    commissionRate: shop.commissionRate ?? COMMISSION_RATE,
  }
}

const toPayout = (p) => ({ id: p.id, amount: p.amount, orders: p.orders, status: p.status, reference: p.reference, createdAt: p.createdAt })

export async function getEarnings(seller, now = new Date()) {
  const when = (test) => ({ $sum: { $cond: [test, '$net', 0] } })
  const free = { $eq: ['$payout', null] }
  const [[sums], payouts] = await Promise.all([
    Commission.aggregate([{ $match: { seller } }, { $group: {
      _id: null, earned: { $sum: '$net' }, available: when({ $and: [free, { $lte: ['$availableAt', now] }] }), waiting: when({ $and: [free, { $gt: ['$availableAt', now] }] }),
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
    await Commission.updateMany({ seller: shop._id, payout: null, availableAt: trusted({ $lte: now }) }, { payout: _id }, { session })
    const covered = await Commission.find({ payout: _id }).select('net').session(session).lean()
    const amount = covered.reduce((sum, c) => sum + c.net, 0)
    if (amount <= 0) throw new ApiError(409, 'NOTHING_TO_PAY', 'You have no balance to withdraw yet.')
    await Payout.create([{ _id, seller: shop._id, amount, orders: covered.length }], { session })
  })
  return getEarnings(shop._id, now)
}
