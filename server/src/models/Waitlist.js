import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types
// Customers who want to hear when a sold-out product is back.
const waitlistSchema = new mongoose.Schema({
  product: { type: ObjectId, ref: 'Product', required: true },
  user: { type: ObjectId, ref: 'User', required: true },
}, { timestamps: true })
waitlistSchema.index({ product: 1, user: 1 }, { unique: true })

export const Waitlist = mongoose.model('Waitlist', waitlistSchema)
