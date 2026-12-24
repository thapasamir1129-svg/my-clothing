import mongoose from 'mongoose'
import { COMMISSION_RATE } from '../config/orders.js'

const paisa = (value) => ({ type: Number, default: value, min: 0, validate: { validator: Number.isInteger, message: 'Money is whole paisa.' } })

// One record holds the settings of the whole marketplace. Until an admin saves it, these defaults apply.
const settingSchema = new mongoose.Schema({
  key: { type: String, default: 'site', unique: true },
  announcement: { type: String, default: 'Free delivery on orders above Rs. 5,000' },
  supportEmail: { type: String, default: 'help@myclothing.test' },
  feeValley: paisa(10000), feeOutside: paisa(20000), freeFrom: paisa(500000), // freeFrom 0: delivery is never free
  commissionRate: { type: Number, default: COMMISSION_RATE, min: 0, max: 50 },
}, { timestamps: true })

export const Setting = mongoose.model('Setting', settingSchema)
