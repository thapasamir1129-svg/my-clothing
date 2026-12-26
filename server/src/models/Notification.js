import mongoose from 'mongoose'

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, required: true },
  link: { type: String, default: '' }, // a page of this website
  read: { type: Boolean, default: false },
}, { timestamps: true })
notificationSchema.index({ user: 1, createdAt: -1 })
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 }) // deleted after 180 days

export const Notification = mongoose.model('Notification', notificationSchema)
