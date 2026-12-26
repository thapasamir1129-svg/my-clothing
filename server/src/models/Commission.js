import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

// Written once, when a sub-order is delivered. The unique sub-order means a sale can never be paid out twice.
const commissionSchema = new mongoose.Schema({
  subOrder: { type: ObjectId, ref: 'SubOrder', required: true, unique: true },
  seller: { type: ObjectId, ref: 'Seller', required: true },
  rate: { type: Number, required: true },
  amount: { type: Number, required: true }, // kept by the marketplace, in paisa
  net: { type: Number, required: true }, // owed to the seller, in paisa. Below 0 when the buyer paid the shop directly: then the shop owes the commission
  direct: { type: Number, default: 0 }, // paisa the shop already received through its own QR
  availableAt: { type: Date, required: true },
  // held: a return is being looked at. reversed: it was returned, so it is never paid
  state: { type: String, enum: ['earned', 'held', 'reversed'], default: 'earned' },
  payout: { type: ObjectId, ref: 'Payout', default: null },
}, { timestamps: true })
commissionSchema.index({ seller: 1, payout: 1, availableAt: 1 })

export const Commission = mongoose.model('Commission', commissionSchema)
