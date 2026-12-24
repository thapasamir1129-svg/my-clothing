import mongoose from 'mongoose'
import { COLORS, GENDERS, SIZES } from '../config/catalog.js'
import { uniqueSlug } from '../utils/slugify.js'

const { ObjectId } = mongoose.Schema.Types
const whole = { validator: Number.isInteger, message: 'Use a whole number.' }

const variantSchema = new mongoose.Schema({
  sku: { type: String, required: true },
  color: { type: String, enum: COLORS, required: true },
  size: { type: String, enum: SIZES, required: true },
  stock: { type: Number, required: true, min: 0, validate: whole },
})

// All money is in paisa (100 paisa = Rs. 1), always a whole number.
const productSchema = new mongoose.Schema({
  seller: { type: ObjectId, ref: 'Seller', required: true },
  category: { type: ObjectId, ref: 'Category', required: true },
  subcategory: { type: ObjectId, ref: 'Category', required: true },
  name: { type: String, required: true },
  slug: { type: String, unique: true },
  sku: { type: String, required: true, unique: true },
  brand: { type: String, required: true },
  description: { type: String, required: true },
  gender: { type: String, enum: GENDERS, required: true },
  price: { type: Number, required: true, min: 1, validate: whole },
  discountPrice: { type: Number, default: null, min: 1 },
  finalPrice: Number, // what the shopper pays; kept in step below so it can be sorted and filtered
  variants: [variantSchema],
  stock: Number, // total of all variants
  images: [{ _id: false, publicId: String, url: String }],
  fabric: String, care: String, fit: String, returns: String, shipping: String,
  flash: { type: Boolean, default: false },
  hidden: { type: Boolean, default: false }, // set by an admin
  sold: { type: Number, default: 0 },
  views: { type: Number, default: 0 },
}, { timestamps: true, optimisticConcurrency: true })

productSchema.index({ name: 'text', brand: 'text', description: 'text' }, { weights: { name: 5, brand: 3, description: 1 } })
productSchema.index({ category: 1, hidden: 1, finalPrice: 1 })
productSchema.index({ seller: 1, createdAt: -1 })
productSchema.index({ 'variants.sku': 1 }, { unique: true })

productSchema.pre('validate', function () {
  this.slug ||= uniqueSlug(this.name, this._id)
  if (this.discountPrice != null && this.discountPrice >= this.price) this.invalidate('discountPrice', 'Discount price must be below the price.')
  if (!this.variants.length) this.invalidate('variants', 'Choose at least one colour and size.')
  for (const v of this.variants) v.sku = `${this.sku}-${v.color}-${v.size}`.toUpperCase()
  this.finalPrice = this.discountPrice ?? this.price
  this.stock = this.variants.reduce((sum, v) => sum + v.stock, 0)
})

export const Product = mongoose.model('Product', productSchema)
