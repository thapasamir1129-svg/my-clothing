import { Category } from '../models/Category.js'
import { Product } from '../models/Product.js'
import { ApiError } from '../utils/ApiError.js'
import { slugify } from '../utils/slugify.js'

export async function getCategoryTree() {
  const all = await Category.find().sort({ _id: 1 }).lean()
  const view = ({ _id, name, slug }) => ({ id: String(_id), name, slug })
  return all.filter((c) => !c.parent).map((c) => ({ ...view(c), subs: all.filter((s) => String(s.parent) === String(c._id)).map(view) }))
}

export async function addCategory({ name, parent = null }) {
  if (parent && !(await Category.exists({ _id: parent, parent: null }))) throw new ApiError(404, 'NOT_FOUND', 'That main category was not found.')
  try {
    return await Category.create({ name, slug: slugify(name), parent })
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, 'DUPLICATE', `That ${parent ? 'subcategory' : 'category'} already exists.`)
    throw error
  }
}

export async function removeCategory(id) {
  const category = await Category.findById(id)
  if (!category) throw new ApiError(404, 'NOT_FOUND', 'That category was not found.')
  const field = category.parent ? 'subcategory' : 'category'
  if (await Product.exists({ [field]: id })) throw new ApiError(409, 'IN_USE', 'Move or delete the products in it first.')
  await Category.deleteMany({ parent: id })
  await category.deleteOne()
}
