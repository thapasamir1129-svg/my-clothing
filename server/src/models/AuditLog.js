import mongoose from 'mongoose'

// A permanent record of what admins did.
const auditLogSchema = new mongoose.Schema({
  admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true },
  target: { type: mongoose.Schema.Types.ObjectId, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } })

export const AuditLog = mongoose.model('AuditLog', auditLogSchema)
