import mongoose from 'mongoose'

const whole = { validator: Number.isInteger, message: 'Use a whole number.' }
const couponSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'Seller', default: null, index: true }, // null: the whole marketplace
  type: { type: String, enum: ['percent', 'flat'], required: true },
  value: { type: Number, required: true, min: 1, validate: whole }, // percent, or paisa for flat
  min: { type: Number, default: 0, min: 0, validate: whole }, // paisa of eligible items
  maxUses: { type: Number, default: null },
  used: { type: Number, default: 0 },
  endsAt: { type: Date, default: null },
  active: { type: Boolean, default: true },
}, { timestamps: true })

export const Coupon = mongoose.model('Coupon', couponSchema)
