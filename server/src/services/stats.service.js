import { AuditLog } from '../models/AuditLog.js'
import { Complaint } from '../models/Complaint.js'
import { Order } from '../models/Order.js'
import { Payment } from '../models/Payment.js'
import { Payout } from '../models/Payout.js'
import { Product } from '../models/Product.js'
import { ReturnRequest } from '../models/ReturnRequest.js'
import { Seller } from '../models/Seller.js'
import { SubOrder } from '../models/SubOrder.js'
import { User } from '../models/User.js'
import { SALE, salesReport } from './earnings.service.js'

// The numbers behind the admin overview and reports.
export async function getMarketplaceStats() {
  const [report, methods, viewed, names, customers, products, orders, applications, payouts, refunds, complaints, returns, extra] = await Promise.all([
    salesReport({}, { shops: [{ $group: { _id: '$seller', orders: { $sum: 1 }, sales: { $sum: SALE }, commission: { $sum: '$commission' } } }, { $sort: { sales: -1, _id: 1 } }] }),
    Order.aggregate([{ $group: { _id: '$payment.method', count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }]),
    Product.find().sort({ views: -1, _id: 1 }).limit(6).select('name views').lean(),
    Seller.find().select('shopName status suspended').lean(),
    User.countDocuments({ role: 'customer' }), Product.countDocuments(), Order.countDocuments(),
    Seller.countDocuments({ status: 'pending' }), Payout.countDocuments({ status: 'requested' }), SubOrder.countDocuments({ refundDue: true }), Complaint.countDocuments({ status: 'open' }), ReturnRequest.countDocuments({ open: true }), Payment.countDocuments({ status: 'attention' }),
  ])
  const { shops, months, delivered, categories, statuses } = report
  return {
    totals: { sales: months.reduce((sum, m) => sum + m.sales, 0), commission: delivered.commission, customers, sellers: names.filter((s) => s.status === 'approved' && !s.suspended).length, products, orders },
    todo: { applications, payouts, refunds: refunds + extra, complaints, returns },
    months, categories, statuses,
    shops: shops.map(({ _id, ...s }) => ({ id: _id, name: names.find((n) => n._id.equals(_id))?.shopName || 'Removed shop', ...s })),
    methods: methods.map((m) => ({ method: m._id, count: m.count })),
    viewed: viewed.map((p) => ({ id: p._id, name: p.name, views: p.views })),
  }
}

// How many orders each customer placed, and what they bought. Rejected, cancelled and unanswered parts are not counted as spent.
export async function customerTotals(ids) {
  const found = await Order.aggregate([
    { $match: { customer: { $in: ids } } },
    { $lookup: { from: SubOrder.collection.name, localField: '_id', foreignField: 'order', as: 'parts' } },
    { $project: { customer: 1, spent: { $sum: { $map: { input: '$parts', in: { $cond: [{ $in: ['$$this.status', ['accepted', 'processing', 'shipped', 'delivered']] }, '$$this.total', 0] } } } } } },
    { $group: { _id: '$customer', orders: { $sum: 1 }, spent: { $sum: '$spent' } } },
  ])
  return new Map(found.map((f) => [String(f._id), { orders: f.orders, spent: f.spent }]))
}

export async function setCommissionRate(adminId, id, rate) {
  const shop = await Seller.findByIdAndUpdate(id, { commissionRate: rate }, { returnDocument: 'after', runValidators: true }).populate('user')
  if (shop) await AuditLog.create({ admin: adminId, action: 'seller.commission', target: shop._id })
  return shop
}
