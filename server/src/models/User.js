import mongoose from 'mongoose'

export const ROLES = ['customer', 'seller', 'admin']

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, required: true },
  role: { type: String, enum: ROLES, default: 'customer', index: true },
  status: { type: String, enum: ['active', 'suspended'], default: 'active' },
  // select: false keeps these out of every query that does not ask for them by name.
  passwordHash: { type: String, required: true, select: false },
  resetTokenHash: { type: String, select: false, index: { sparse: true } },
  resetExpiresAt: { type: Date, select: false },
}, { timestamps: true })

// The only user fields that ever leave the server.
userSchema.methods.toPublic = function () {
  const { id, name, email, phone, role, status, createdAt } = this
  return { id, name, email, phone, role, status, createdAt }
}

export const User = mongoose.model('User', userSchema)
