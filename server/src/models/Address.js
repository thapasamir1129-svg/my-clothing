import mongoose from 'mongoose'

const text = { type: String, required: true }
const addressSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: text, phone: text, line: text, city: text, district: text,
}, { timestamps: true })

addressSchema.methods.toPublic = function () {
  const { id, name, phone, line, city, district } = this
  return { id, name, phone, line, city, district }
}

export const Address = mongoose.model('Address', addressSchema)
