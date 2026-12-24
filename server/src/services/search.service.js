import mongoose from 'mongoose'
import { Category } from '../models/Category.js'
import { Product } from '../models/Product.js'
import { Seller } from '../models/Seller.js'
import { PARTS, toProduct } from './product.service.js'

const { trusted } = mongoose
const SORTS = { popular: { views: -1 }, newest: { createdAt: -1 }, best: { sold: -1 }, low: { finalPrice: 1 }, high: { finalPrice: -1 }, deal: { off: -1 } }
const oneOf = (values) => ({ $in: values })

// Matches the start of a word, so "jack" finds "Denim jacket" but "men" does not find "women".
const wordStart = (word) => new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i')

// Splits a search into base (which section of the shop) and picks (the filters the shopper ticked).
async function read(query) {
  const [categories, shops] = await Promise.all([
    Category.find().lean(),
    Seller.find({ status: 'approved', suspended: false }).select('shopName slug').lean(),
  ])
  const ids = (list, test) => list.filter(test).map((x) => x._id)
  const { q, ids: only, section, shop, gender, category, sub, brand, size, color, min, max, rating, sale, inStock } = query

  const base = { hidden: false, seller: oneOf(ids(shops, (s) => !shop || s.slug === shop)) }
  if (only) base._id = oneOf(only.map((id) => new mongoose.Types.ObjectId(id)))
  if (section) base.category = oneOf(ids(categories, (c) => !c.parent && c.slug === section))
  if (gender) base.gender = oneOf(gender === 'Kids' ? ['Kids'] : [gender, 'Unisex'])
  if (q) {
    base.$and = q.split(/\s+/).slice(0, 8).map((word) => {
      const match = wordStart(word)
      const places = oneOf(ids(categories, (c) => match.test(c.name)))
      return { $or: [{ name: match }, { brand: match }, { gender: match }, { 'variants.color': match }, { category: places }, { subcategory: places }, { seller: oneOf(ids(shops, (s) => match.test(s.shopName))) }] }
    })
  }

  // Size, colour and stock must be true of the same variant. "skip" leaves one filter out.
  const variant = (skip) => ({
    ...(size && skip !== 'size' && { size: oneOf(size) }),
    ...(color && skip !== 'color' && { color: oneOf(color) }),
    ...(inStock && { stock: { $gt: 0 } }),
  })
  const match = (skip) => {
    const parts = [base]
    if (category && skip !== 'category') parts.push({ category: oneOf(ids(categories, (c) => !c.parent && category.includes(c.slug))) })
    if (sub && skip !== 'sub') parts.push({ subcategory: oneOf(ids(categories, (c) => c.parent && sub.includes(c.slug))) })
    if (brand && skip !== 'brand') parts.push({ brand: oneOf(brand) })
    if (min != null) parts.push({ finalPrice: { $gte: min } })
    if (max != null) parts.push({ finalPrice: { $lte: max } })
    if (rating) parts.push({ rating: { $gte: rating } })
    if (sale) parts.push({ discountPrice: { $ne: null } })
    if (Object.keys(variant(skip)).length) parts.push({ variants: { $elemMatch: variant(skip) } })
    return { $and: parts }
  }
  return { base, match, variant, categories }
}

// Loads products in the order of the given IDs.
async function load(ids) {
  const found = await Product.find({ _id: trusted(oneOf(ids)) }).populate(PARTS)
  const byId = new Map(found.map((p) => [p.id, p]))
  return ids.map((id) => byId.get(String(id))).filter(Boolean).map(toProduct)
}

const topStages = (match, sort, page, limit) => [
  { $match: match },
  { $set: { soldOut: { $lte: ['$stock', 0] }, off: { $subtract: [1, { $divide: ['$finalPrice', '$price'] }] } } },
  { $sort: { soldOut: 1, ...SORTS[sort], _id: -1 } }, // sold-out products always come last
  { $skip: (page - 1) * limit }, { $limit: limit }, { $project: { _id: 1 } },
]

export async function searchProducts(query) {
  const { sort = 'popular', page = 1, limit = 20 } = query
  const { match } = await read(query)
  const [rows, [counted]] = await Promise.all([
    Product.aggregate(topStages(match(), sort, page, limit)),
    Product.aggregate([{ $match: match() }, { $count: 'total' }]),
  ])
  const total = counted?.total || 0
  return { data: await load(rows.map((r) => r._id)), page, totalPages: Math.max(1, Math.ceil(total / limit)), total }
}

// Listed products by ID, for bags and wishlists.
export async function listedProducts(ids) {
  if (!ids.length) return []
  return (await load([...new Set(ids.map(String))])).filter((p) => p.listed)
}

// The choices to show for each filter, with how many products each would give.
export async function getFilters(query) {
  const { base, match, variant, categories } = await read(query)
  const fields = { category: '$category', sub: '$subcategory', brand: '$brand', size: '$variants.size', color: '$variants.color' }
  const stages = {}
  for (const [name, path] of Object.entries(fields)) {
    const perVariant = path.startsWith('$variants')
    const split = perVariant ? [{ $unwind: '$variants' }] : []
    const same = Object.fromEntries(Object.entries(variant(name)).map(([k, v]) => [`variants.${k}`, v]))
    stages[name] = [{ $match: match(name) }, ...split, ...(perVariant ? [{ $match: same }] : []), { $group: { _id: { value: path, product: '$_id' } } }, { $group: { _id: '$_id.value', count: { $sum: 1 } } }]
    stages[`${name}All`] = [...split, { $group: { _id: path } }]
  }
  const [found] = await Product.aggregate([{ $match: base }, { $facet: stages }])

  const names = new Map(categories.map((c) => [String(c._id), c.name]))
  const data = {}
  for (const name of Object.keys(fields)) {
    const counts = {} // subcategories with the same name in different categories are shown as one
    const label = ({ _id }) => names.get(String(_id)) ?? _id
    for (const row of found[`${name}All`]) counts[label(row)] = 0
    for (const row of found[name]) counts[label(row)] = (counts[label(row)] || 0) + row.count
    data[name] = Object.entries(counts).map(([value, count]) => ({ value, count })).sort((a, b) => a.value.localeCompare(b.value))
  }
  return data
}

// Four lists that share many products, so the products are loaded once.
export async function getHome() {
  const [all, sale] = await Promise.all([read({ inStock: '1' }), read({ inStock: '1', sale: '1' })])
  const top = (search, sort) => Product.aggregate(topStages(search.match(), sort, 1, 12))
  const lists = await Promise.all([
    top(all, 'newest'), top(all, 'best'), top(sale, 'deal'),
    // The most viewed product of each subcategory, for the category pictures.
    Product.aggregate([{ $match: all.base }, { $sort: { views: -1, _id: 1 } }, { $group: { _id: { c: '$category', s: '$subcategory' }, product: { $first: '$_id' }, views: { $first: '$views' } } }, { $sort: { views: -1, product: 1 } }, { $limit: 60 }, { $project: { _id: '$product' } }]),
  ])
  const ids = lists.map((rows) => rows.map((r) => String(r._id)))
  const products = new Map((await load([...new Set(ids.flat())])).map((p) => [p.id, p]))
  const [newest, best, deals, samples] = ids.map((list) => list.map((id) => products.get(id)).filter(Boolean))
  return { newest, best, deals, samples }
}
