import mongoose from 'mongoose'

// Payment pictures are kept here and not on Cloudinary, because Cloudinary links can be opened by anyone who has them.
const storedImageSchema = new mongoose.Schema({
  kind: { type: String, enum: ['qr', 'proof'], required: true }, // a proof is never sent out by the public QR address
  type: { type: String, enum: ['image/png', 'image/jpeg', 'image/webp'], required: true },
  data: { type: Buffer, required: true },
}, { timestamps: true })

export const StoredImage = mongoose.model('StoredImage', storedImageSchema)
