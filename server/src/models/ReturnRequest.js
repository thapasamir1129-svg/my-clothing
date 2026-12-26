import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types
const returnSchema = new mongoose.Schema({
  subOrder: { type: ObjectId, ref: 'SubOrder', required: true },
  number: { type: String, required: true },
  user: { type: ObjectId, ref: 'User', required: true, index: true },
  seller: { type: ObjectId, ref: 'Seller', required: true },
  type: { type: String, enum: ['return', 'exchange'], required: true },
  reason: { type: String, required: true },
  amount: { type: Number, required: true }, // paisa for the items. The delivery fee is not returned
  status: { type: String, enum: ['requested', 'approved', 'rejected', 'completed'], default: 'requested' },
  note: { type: String, default: '' }, // why it was rejected
  reference: { type: String, default: '' }, // the transfer that paid it back
  open: { type: Boolean, default: true }, // still being handled
}, { timestamps: true })
returnSchema.index({ subOrder: 1 }, { unique: true, partialFilterExpression: { open: true }, name: 'one_open_request' })

export const ReturnRequest = mongoose.model('ReturnRequest', returnSchema)
