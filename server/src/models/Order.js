import mongoose from 'mongoose'
import { ORDER_FLOW, PAYMENT_METHODS } from '../config/orders.js'

const money = { type: Number, required: true, min: 0, validate: { validator: Number.isInteger, message: 'Money is whole paisa.' } }

// What the customer sees: one order, whatever number of shops it came from. Each shop's part is a SubOrder.
const orderSchema = new mongoose.Schema({
  number: { type: String, required: true, unique: true },
  checkoutKey: { type: String, unique: true, sparse: true }, // one per checkout, so nothing is ordered twice
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true }, // null for guests
  email: { type: String, required: true },
  address: { name: String, phone: String, line: String, city: String, district: String }, // a copy, so later edits change nothing here
  coupon: { type: String, default: '' },
  subtotal: money, discount: money, deliveryFee: money, total: money,
  payment: {
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    status: { type: String, enum: ['pending', 'paid', 'failed'], default: 'pending' },
    ref: { type: String, default: '' },
    expiresAt: { type: Date, default: null }, // online orders: pay before this, or the order is cancelled
  },
  status: { type: String, enum: [...ORDER_FLOW, 'partly_shipped', 'partly_delivered', 'cancelled', 'returned'], default: 'pending' }, // worked out from the parts
}, { timestamps: true })

orderSchema.index({ 'payment.status': 1, 'payment.expiresAt': 1 })

export const Order = mongoose.model('Order', orderSchema)
