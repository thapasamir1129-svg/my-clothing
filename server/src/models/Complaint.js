import mongoose from 'mongoose'

// A message to the marketplace team, from a customer, a seller or a visitor.
const complaintSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true }, // null for visitors
  role: { type: String, enum: ['visitor', 'customer', 'seller', 'admin'], required: true },
  from: { type: String, required: true },
  email: { type: String, required: true },
  subject: { type: String, required: true },
  text: { type: String, required: true },
  status: { type: String, enum: ['open', 'resolved'], default: 'open' },
  reply: { type: String, default: '' },
}, { timestamps: true })
complaintSchema.index({ status: 1, createdAt: -1 })

export const Complaint = mongoose.model('Complaint', complaintSchema)
