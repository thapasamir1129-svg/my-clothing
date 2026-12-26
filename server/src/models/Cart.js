import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

// Holds only what was picked and how many. Prices and stock are always read from the product.
const cartSchema = new mongoose.Schema({
  user: { type: ObjectId, ref: 'User', required: true, unique: true },
  items: [{
    _id: false,
    product: { type: ObjectId, ref: 'Product', required: true },
    variant: { type: ObjectId, required: true },
    qty: { type: Number, required: true, min: 1 },
  }],
}, { timestamps: true, optimisticConcurrency: true })

export const Cart = mongoose.model('Cart', cartSchema)
