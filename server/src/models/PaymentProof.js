import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

// What a buyer sent after paying a shop's QR. It is a claim: only the shop can say whether the money arrived.
const paymentProofSchema = new mongoose.Schema({
  transactionId: { type: String, required: true, unique: true }, // one payment can never be used for two orders, also after a rejection
  order: { type: ObjectId, ref: 'Order', required: true },
  subOrder: { type: ObjectId, ref: 'SubOrder', required: true, index: true },
  seller: { type: ObjectId, ref: 'Seller', required: true },
  amount: { type: Number, required: true }, // paisa
  paidTo: { type: String, default: '' }, // the account name shown to the buyer at that moment
  image: { type: ObjectId, ref: 'StoredImage', default: null },
  status: { type: String, enum: ['submitted', 'confirmed', 'rejected'], default: 'submitted' },
  note: { type: String, default: '' },
  decidedAt: { type: Date, default: null },
}, { timestamps: true })

export const PaymentProof = mongoose.model('PaymentProof', paymentProofSchema)
