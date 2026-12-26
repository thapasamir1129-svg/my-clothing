import mongoose from 'mongoose'

// One per signed-in browser. Only hashes are stored, so a leaked database cannot be used to sign in.
const sessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  previousHash: { type: String, index: true },
  rotatedAt: Date,
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } }, // MongoDB deletes it after this time
}, { timestamps: true })

export const Session = mongoose.model('Session', sessionSchema)
