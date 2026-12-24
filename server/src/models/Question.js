import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types
const questionSchema = new mongoose.Schema({
  product: { type: ObjectId, ref: 'Product', required: true, index: true },
  seller: { type: ObjectId, ref: 'Seller', required: true, index: true },
  user: { type: ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  text: { type: String, required: true },
  answer: { type: String, default: '' }, // shoppers see a question once it is answered
}, { timestamps: true })

export const Question = mongoose.model('Question', questionSchema)
