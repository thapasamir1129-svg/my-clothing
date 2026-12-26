import mongoose from 'mongoose'
import { SHOP_TYPES } from '../config/catalog.js'
import { uniqueSlug } from '../utils/slugify.js'

const sellerSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  shopName: { type: String, required: true },
  slug: { type: String, unique: true },
  address: { type: String, required: true },
  type: { type: String, enum: SHOP_TYPES, required: true },
  description: { type: String, required: true },
  pan: { type: String, required: true },
  bank: { bankName: String, holder: String, accountLast4: String, esewa: String, khalti: String, mobile: String },
  qr: { accountName: String, image: { type: mongoose.Schema.Types.ObjectId, ref: 'StoredImage' } }, // the shop's own payment QR. No image: buyers cannot pay this way
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  note: { type: String, default: '' }, // why the application was rejected
  commissionRate: { type: Number, default: null, min: 0, max: 100 }, // null: the marketplace's normal rate
  suspended: { type: Boolean, default: false }, // follows the owner's account
}, { timestamps: true })

sellerSchema.pre('validate', function () { this.slug ||= uniqueSlug(this.shopName, this._id) })

// What shoppers may see.
sellerSchema.methods.toPublic = function () {
  const { id, shopName, slug, address, description } = this
  return { id, shopName, slug, address, description }
}
// What the owner and admins may see.
sellerSchema.methods.toPrivate = function () {
  const { type, pan, bank, status, note, suspended, commissionRate, createdAt } = this
  const { bankName = '', holder = '', accountLast4 = '', esewa = '', khalti = '', mobile = '' } = bank || {}
  return { ...this.toPublic(), type, pan, bank: { bankName, holder, accountLast4, esewa, khalti, mobile }, qr: this.qr?.image ? { accountName: this.qr.accountName, image: this.qr.image } : null, status, note, suspended, commissionRate, createdAt }
}

export const Seller = mongoose.model('Seller', sellerSchema)
