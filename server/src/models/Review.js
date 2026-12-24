import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types
const reviewSchema = new mongoose.Schema({
  product: { type: ObjectId, ref: 'Product', required: true },
  user: { type: ObjectId, ref: 'User', required: true },
  subOrder: { type: ObjectId, ref: 'SubOrder', required: true }, // the delivered order that proves they bought it
  seller: { type: ObjectId, ref: 'Seller', required: true, index: true },
  name: { type: String, required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  text: { type: String, required: true },
  reply: { type: String, default: '' },
  hidden: { type: Boolean, default: false }, // by an admin
}, { timestamps: true })
reviewSchema.index({ product: 1, user: 1 }, { unique: true })

export const Review = mongoose.model('Review', reviewSchema)
