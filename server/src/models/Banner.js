import mongoose from 'mongoose'

const bannerSchema = new mongoose.Schema({
  title: { type: String, required: true },
  text: { type: String, required: true },
  link: { type: String, required: true }, // a page of this website, for example /shop
  active: { type: Boolean, default: true },
}, { timestamps: true })

export const Banner = mongoose.model('Banner', bannerSchema)
