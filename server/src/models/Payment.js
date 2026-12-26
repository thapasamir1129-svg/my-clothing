import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

// One try at paying an order online. An order can have several, for example when the first one was cancelled.
const paymentSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true }, // our name for this try. Sent to the provider, and used in the return address
  order: { type: ObjectId, ref: 'Order', required: true, index: true },
  number: { type: String, required: true }, // same as the order's number
  parts: [{ type: ObjectId, ref: 'SubOrder' }], // the shops' parts this amount pays for
  provider: { type: String, enum: ['esewa', 'khalti'], required: true },
  providerId: { type: String, default: '' }, // Khalti's pidx
  amount: { type: Number, required: true, min: 1, validate: { validator: Number.isInteger, message: 'Money is whole paisa.' } },
  // attention: the money arrived but does not belong to an unpaid order, so an admin must send it back
  status: { type: String, enum: ['started', 'paid', 'failed', 'attention', 'refunded'], default: 'started' },
  reason: { type: String, enum: ['', 'duplicate', 'amount'], default: '' },
  received: { type: Number, default: null }, // paisa, as reported by the provider
  transactionId: { type: String, default: null }, // the provider's receipt number
  refundRef: { type: String, default: '' },
  checkedAt: { type: Date, default: null },
}, { timestamps: true })
paymentSchema.index({ status: 1, checkedAt: 1 })
// One receipt can never pay for two orders.
paymentSchema.index({ provider: 1, transactionId: 1 }, { unique: true, partialFilterExpression: { transactionId: { $type: 'string' } } })

export const Payment = mongoose.model('Payment', paymentSchema)
