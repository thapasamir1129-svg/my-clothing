import mongoose from 'mongoose'
import { AuditLog } from '../models/AuditLog.js'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { Question } from '../models/Question.js'
import { Review } from '../models/Review.js'
import { SubOrder } from '../models/SubOrder.js'
import { Waitlist } from '../models/Waitlist.js'
import { ApiError } from '../utils/ApiError.js'
import { tell, tellSeller } from './notification.service.js'
import { listedProducts } from './search.service.js'

const { trusted } = mongoose
const PRODUCT = { path: 'product', select: 'name slug' }
const about = (x) => ({ product: x.product?.name || 'Removed product', slug: x.product?.slug || '' })
const toReview = ({ id, name, rating, text, reply, createdAt }) => ({ id, name, rating, text, reply, createdAt })
const toQuestion = ({ id, name, text, answer, createdAt }) => ({ id, name, text, answer, createdAt })
const missing = (what) => new ApiError(404, 'NOT_FOUND', `That ${what} was not found.`)
const firstName = (user) => user.name.split(' ')[0]

async function listed(id) {
  const [product] = await listedProducts([id])
  if (!product) throw missing('product')
  return product
}

// The average is kept on the product, so lists can show, filter and sort by it.
async function countAgain(product) {
  const [found] = await Review.aggregate([{ $match: { product: new mongoose.Types.ObjectId(product), hidden: false } }, { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } }])
  await Product.updateOne({ _id: product }, { rating: found?.average || 0, ratingCount: found?.count || 0 }, { timestamps: false })
}

// Reviews and answered questions, for everyone.
export async function getOpinions(product) {
  const [reviews, questions] = await Promise.all([
    Review.find({ product, hidden: false }).sort({ _id: -1 }).limit(100),
    Question.find({ product, answer: trusted({ $ne: '' }) }).sort({ _id: -1 }).limit(100),
  ])
  return { reviews: reviews.map(toReview), questions: questions.map(toQuestion) }
}

// The delivered order in which this customer bought this product, if there is one.
async function findPurchase(user, product) {
  const orders = await Order.find({ customer: user }).select('_id').lean()
  return SubOrder.findOne({ order: trusted({ $in: orders.map((o) => o._id) }), status: 'delivered', 'items.product': product }).select('seller').lean()
}

// What the signed-in customer can do on a product page.
export async function getMyPart(user, product) {
  const [bought, reviewed, waiting] = await Promise.all([findPurchase(user, product), Review.exists({ user, product }), Waitlist.exists({ user, product })])
  return { canReview: !!bought && !reviewed, reviewed: !!reviewed, waiting: !!waiting }
}

export async function addReview(user, product, { rating, text }) {
  const bought = await findPurchase(user._id, product)
  if (!bought) throw new ApiError(403, 'NOT_BOUGHT', 'You can review this after your order of it is delivered.')
  try {
    await Review.create({ product, user: user._id, subOrder: bought._id, seller: bought.seller, name: firstName(user), rating, text })
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, 'ALREADY_REVIEWED', 'You have already reviewed this product.')
    throw error
  }
  await Promise.all([countAgain(product), tellSeller(bought.seller, `New ${rating}-star review.`, '/seller/reviews')])
  return getOpinions(product)
}

export async function askQuestion(user, id, text) {
  const product = await listed(id)
  const saved = await Question.create({ product: id, seller: product.seller.id, user: user._id, name: firstName(user), text })
  await tellSeller(product.seller.id, `New question on ${product.name}.`, '/seller/reviews')
  return toQuestion(saved)
}

export async function joinWaitlist(user, id) {
  const product = await listed(id)
  if (product.stock > 0) throw new ApiError(409, 'IN_STOCK', 'This product is in stock again.')
  await Waitlist.updateOne({ user, product: id }, { user, product: id }, { upsert: true })
}

export async function listForSeller(seller) {
  const [reviews, questions] = await Promise.all([Review, Question].map((m) => m.find({ seller }).sort({ _id: -1 }).limit(200).populate(PRODUCT)))
  return { reviews: reviews.map((r) => ({ ...toReview(r), ...about(r), hidden: r.hidden })), questions: questions.map((q) => ({ ...toQuestion(q), ...about(q) })) }
}
export async function replyToReview(seller, id, reply) {
  const review = await Review.findOneAndUpdate({ _id: id, seller }, { reply }, { returnDocument: 'after' }).populate(PRODUCT)
  if (!review) throw missing('review')
  await tell(review.user, `The shop replied to your review of ${about(review).product}.`, `/product/${about(review).slug}`)
}
export async function answerQuestion(seller, id, answer) {
  const question = await Question.findOneAndUpdate({ _id: id, seller }, { answer }, { returnDocument: 'after' }).populate(PRODUCT)
  if (!question) throw missing('question')
  await tell(question.user, `Your question about ${about(question).product} was answered.`, `/product/${about(question).slug}`)
}

export async function listAllReviews({ page, limit }) {
  const [found, total] = await Promise.all([Review.find().sort({ _id: -1 }).skip((page - 1) * limit).limit(limit).populate(PRODUCT), Review.countDocuments()])
  return { data: found.map((r) => ({ ...toReview(r), ...about(r), hidden: r.hidden })), page, totalPages: Math.max(1, Math.ceil(total / limit)), total }
}
// hidden: true or false, or null to delete the review.
export async function moderateReview(adminId, id, hidden) {
  const review = await (hidden === null ? Review.findByIdAndDelete(id) : Review.findByIdAndUpdate(id, { hidden }))
  if (!review) throw missing('review')
  await countAgain(review.product)
  await AuditLog.create({ admin: adminId, action: `review.${hidden === null ? 'deleted' : hidden ? 'hidden' : 'shown'}`, target: review._id })
}
