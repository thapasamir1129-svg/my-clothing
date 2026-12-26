import mongoose from 'mongoose'
import { ORDER_FLOW, STOPPED } from '../config/orders.js'

const { ObjectId } = mongoose.Schema.Types
const money = { type: Number, required: true, min: 0, validate: { validator: Number.isInteger, message: 'Money is whole paisa.' } }
const status = { type: String, enum: [...ORDER_FLOW, ...STOPPED, 'returned'] }

// Set only when the buyer pays this part to the shop's own QR. Only the shop can move it to confirmed.
const qrSchema = new mongoose.Schema({
  status: { type: String, enum: ['waiting', 'submitted', 'confirmed', 'rejected'], default: 'waiting' },
  amount: money, // what the buyer pays this shop: its total and its share of the delivery fee
  proof: { type: ObjectId, ref: 'PaymentProof', default: null }, // the newest one
  transactionId: { type: String, default: '' },
  hasImage: { type: Boolean, default: false },
  note: { type: String, default: '' }, // why the shop rejected the payment
  expiresAt: { type: Date, required: true }, // send a transaction ID before this, or the part is cancelled
}, { _id: false })

// One shop's part of an order. Names and prices are copies of what was bought.
const subOrderSchema = new mongoose.Schema({
  order: { type: ObjectId, ref: 'Order', required: true },
  number: { type: String, required: true }, // same as the order's number
  seller: { type: ObjectId, ref: 'Seller', required: true },
  items: [{
    _id: false, product: { type: ObjectId, ref: 'Product', required: true }, variant: { type: ObjectId, required: true },
    name: String, sku: String, color: String, size: String, category: String, price: money, qty: { type: Number, required: true, min: 1 },
  }],
  subtotal: money,
  shopDiscount: money, // the shop's own coupon: lowers what the seller earns
  platformDiscount: money, // a sitewide coupon: paid for by the marketplace
  total: money,
  deliveryShare: { type: Number, default: 0 }, // paisa. Only for orders paid by QR, where each shop collects its own share
  qr: { type: qrSchema, default: undefined },
  commissionRate: { type: Number, required: true, min: 0, max: 100 }, // the rate on the day of the order
  commission: money,
  net: money,
  status: { ...status, default: 'pending' },
  history: [{ _id: false, status, at: Date }],
  cancelReason: { type: String, default: '' }, // written by the admin who cancelled it
  refundDue: { type: Boolean, default: false }, // paid online, then rejected or cancelled
  refundAmount: { type: Number, default: null }, // paisa. The last part to stop also gives back the delivery fee
  refundRef: { type: String, default: '' }, // the transfer that paid it back
  refundedAt: { type: Date, default: null },
}, { timestamps: true })

subOrderSchema.index({ order: 1, seller: 1 }, { unique: true })
subOrderSchema.index({ seller: 1, number: 1 }, { unique: true })
subOrderSchema.index({ seller: 1, createdAt: -1 })

subOrderSchema.index({ 'qr.expiresAt': 1 }, { sparse: true })

export const SubOrder = mongoose.model('SubOrder', subOrderSchema)
