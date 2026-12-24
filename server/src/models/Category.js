import mongoose from 'mongoose'

// Two levels: main categories have no parent, subcategories point to one.
const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
}, { timestamps: true })

categorySchema.index({ parent: 1, slug: 1 }, { unique: true }) // "T-shirts" may exist once under each main category

export const Category = mongoose.model('Category', categorySchema)
