import mongoose from 'mongoose'

const payoutSchema = new mongoose.Schema({
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'Seller', required: true, index: true },
  amount: { type: Number, required: true, min: 1 }, // paisa
  orders: { type: Number, required: true }, // how many sales it covers
  status: { type: String, enum: ['requested', 'paid', 'rejected'], default: 'requested' },
  reference: { type: String, default: '' }, // the bank or wallet transfer, filled in by an admin
  note: { type: String, default: '' }, // why it was rejected
}, { timestamps: true })

export const Payout = mongoose.model('Payout', payoutSchema)
