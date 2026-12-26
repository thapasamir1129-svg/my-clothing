import { AuditLog } from '../models/AuditLog.js'
import { Category } from '../models/Category.js'
import { Product } from '../models/Product.js'
import { ApiError } from '../utils/ApiError.js'
import { tellWaiting } from './notification.service.js'
import { imageFromId } from './upload.service.js'

export const PARTS = [['seller'], ['category', 'name slug'], ['subcategory', 'name slug']].map(([path, select]) => ({ path, select }))
const missing = () => new ApiError(404, 'NOT_FOUND', 'That product was not found.')

export function toProduct(p) {
  const place = (c) => c && { id: c.id, name: c.name, slug: c.slug }
  return {
    id: p.id, slug: p.slug, sku: p.sku, name: p.name, brand: p.brand, description: p.description, gender: p.gender,
    price: p.price, discountPrice: p.discountPrice, finalPrice: p.finalPrice, stock: p.stock,
    variants: p.variants.map((v) => ({ id: v.id, sku: v.sku, color: v.color, size: v.size, stock: v.stock })),
    images: p.images.map(({ publicId, url }) => ({ publicId, url })),
    category: place(p.category), subcategory: place(p.subcategory), seller: p.seller?.toPublic(),
    fabric: p.fabric, care: p.care, fit: p.fit, returns: p.returns, shipping: p.shipping,
    flash: p.flash, hidden: p.hidden, sold: p.sold, views: p.views, rating: p.rating || 0, ratingCount: p.ratingCount || 0, createdAt: p.createdAt,
    listed: !p.hidden && p.seller?.status === 'approved' && !p.seller.suspended, // can shoppers see it?
  }
}

async function page(filter, { page, limit }) {
  const [items, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate(PARTS),
    Product.countDocuments(filter),
  ])
  return { data: items.map(toProduct), page, totalPages: Math.max(1, Math.ceil(total / limit)), total }
}

// Finds a product by its address or its ID, and counts the view.
export async function getListedProduct(key) {
  const product = await Product.findOne({ ...(/^[0-9a-f]{24}$/i.test(key) ? { _id: key } : { slug: key }), hidden: false }).populate(PARTS)
  const view = product && toProduct(product)
  if (!view?.listed) throw missing()
  await Product.updateOne({ _id: product._id }, { $inc: { views: 1 } }, { timestamps: false })
  return view
}

export const listProducts = (scope, query) => page(scope, query)

// scope limits what the caller may touch: { seller: shop._id } for sellers, {} for admins.
async function findOwn(scope, id) {
  const product = await Product.findOne({ ...scope, _id: id })
  if (!product) throw missing()
  return product
}

async function checkPlace({ category, subcategory }) {
  if (!(await Category.exists({ _id: subcategory, parent: category }))) throw new ApiError(422, 'VALIDATION', 'Check the highlighted fields.', { subcategory: 'Choose a subcategory of this category.' })
}

async function save(product) {
  try {
    await product.save()
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, 'DUPLICATE', 'That SKU is already used.', { sku: 'That SKU is already used.' })
    if (error.name === 'VersionError') throw new ApiError(409, 'CHANGED', 'This product was just changed somewhere else. Reload and try again.')
    throw error
  }
  if (product.stock > 0 && !product.hidden) await tellWaiting([product._id])
  return toProduct(await product.populate(PARTS))
}

export async function createProduct(shop, { images, ...data }, config) {
  await checkPlace(data)
  return save(new Product({ ...data, seller: shop._id, images: images.map((id) => imageFromId(id, shop._id, config)) }))
}

export async function updateProduct(scope, id, { images, variants, ...data }, config) {
  const product = await findOwn(scope, id)
  product.set(data)
  if (data.category || data.subcategory) await checkPlace(product)
  if (images) product.images = images.map((i) => product.images.find((old) => old.publicId === i) || imageFromId(i, product.seller, config))
  if (variants) {
    const old = new Map(product.variants.map((v) => [`${v.color}/${v.size}`, v._id]))
    product.variants = variants.map((v) => ({ ...v, _id: old.get(`${v.color}/${v.size}`) })) // carts and orders keep pointing at the same variant
  }
  return save(product)
}

export async function setStock(scope, id, changes) {
  const product = await findOwn(scope, id)
  for (const { id: variantId, stock } of changes) {
    const variant = product.variants.id(variantId)
    if (!variant) throw new ApiError(404, 'NOT_FOUND', 'That colour and size was not found.')
    variant.stock = stock
  }
  return save(product)
}

export async function deleteProduct(scope, id) {
  const product = await findOwn(scope, id)
  await product.deleteOne()
}

export async function setHidden(id, hidden) {
  const product = await findOwn({}, id)
  product.hidden = hidden
  return save(product)
}

export const recordAdmin = (adminId, action, target) => AuditLog.create({ admin: adminId, action, target })
