// Creates the demo accounts, shops, categories and products. Anything that already exists is left alone.
import { readFileSync } from 'node:fs'
import { connectDb, disconnectDb } from '../src/config/db.js'
import { loadEnv } from '../src/config/env.js'
import { Address } from '../src/models/Address.js'
import { Banner } from '../src/models/Banner.js'
import { Complaint } from '../src/models/Complaint.js'
import { Category } from '../src/models/Category.js'
import { Product } from '../src/models/Product.js'
import { Seller } from '../src/models/Seller.js'
import { User } from '../src/models/User.js'
import { Coupon } from '../src/models/Coupon.js'
import { Question } from '../src/models/Question.js'
import { Review } from '../src/models/Review.js'
import { addReview } from '../src/services/review.service.js'
import { Order } from '../src/models/Order.js'
import { PARTS } from '../src/services/product.service.js'
import { SAMPLE_ORDERS, saveSampleOrder } from './sample-orders.js'
import { hashPassword } from '../src/services/auth.service.js'
import { slugify } from '../src/utils/slugify.js'

const demo = JSON.parse(readFileSync(new URL('./data/demo-catalog.json', import.meta.url)))
// Fixed IDs, because the website's sample orders and reviews refer to them (client/src/data/seed.js).
const fixedId = (start, n) => start + String(n).padStart(24 - start.length, '0')

const ACCOUNTS = [
  ['admin', 'Marketplace Admin', 'admin@myclothing.test', 'admin123'],
  ['customer', 'Sita Sharma', 'customer@myclothing.test', 'customer123'],
  ['customer', 'Ramesh Thapa', 'ramesh@myclothing.test', 'customer123'],
  ['seller', 'Anil Shrestha', 'seller@myclothing.test', 'seller123'],
  ['seller', 'Mina Gurung', 'seller2@myclothing.test', 'seller123'],
  ['seller', 'Bikash Rai', 'pending@myclothing.test', 'seller123'],
]

try {
  const env = loadEnv()
  if (env.NODE_ENV === 'production') throw new Error('These passwords are public. Never create demo accounts on the live site.')
  await connectDb(env.MONGODB_URI, { dnsServers: env.DNS_SERVERS })
  for (const [role, name, email, password] of ACCOUNTS) {
    if (await User.exists({ email })) { console.log(`exists   ${email}`); continue }
    await User.create({ role, name, email, phone: '9800000000', passwordHash: await hashPassword(password) })
    console.log(`created  ${email}`)
  }

  const sita = await User.findOne({ email: 'customer@myclothing.test' })
  if (!(await Address.exists({ user: sita._id }))) await Address.create({ user: sita._id, name: 'Sita Sharma', phone: '9800000000', line: 'Baneshwor, Ward 10', city: 'Kathmandu', district: 'Kathmandu' })

  const count = { categories: 0, shops: 0, products: 0, orders: 0 }
  const category = async (name, parent) => {
    const key = { slug: slugify(name), parent }
    const found = await Category.findOne(key)
    if (!found) count.categories++
    return found || Category.create({ ...key, name })
  }
  const places = {}
  for (const { name, subs } of demo.categories) {
    const main = await category(name, null)
    for (const sub of subs) places[`${name}/${sub}`] = { category: main._id, subcategory: (await category(sub, main._id))._id }
  }

  const shops = {}
  for (const [i, { owner, ...shop }] of demo.shops.entries()) {
    const user = await User.findOne({ email: owner })
    shops[i + 1] = await Seller.findOne({ user: user._id })
    if (!shops[i + 1]) { shops[i + 1] = await Seller.create({ ...shop, _id: fixedId('5e11e2', i + 1), user: user._id }); count.shops++ }
  }

  await Product.init()
  for (const [i, { shop, category, sub, colors, sizes, stock, added, price, discountPrice, ...p }] of demo.products.entries()) {
    if (await Product.exists({ sku: p.sku })) continue
    const kinds = colors.flatMap((color) => sizes.map((size) => ({ color, size })))
    const variants = kinds.map((v, n) => ({ ...v, stock: Math.floor(stock / kinds.length) + (n < stock % kinds.length ? 1 : 0) }))
    await Product.create({ ...p, ...places[`${category}/${sub}`], _id: fixedId('ca7a10', i + 1), seller: shops[shop]._id, variants, price: price * 100, discountPrice: discountPrice ? discountPrice * 100 : null, createdAt: new Date(added) })
    count.products++
  }
  const buyers = [sita, await User.findOne({ email: 'ramesh@myclothing.test' })]
  for (const [i, [daysAgo, buyer, method, items, statuses]] of SAMPLE_ORDERS.entries()) {
    const number = `MC-${2001 + i}`
    if (await Order.exists({ number })) continue
    const lines = []
    for (const [n, qty] of items) {
      const product = await Product.findById(fixedId('ca7a10', n)).populate(PARTS)
      if (product) lines.push({ product, variant: product.variants[0]._id, qty })
    }
    if (lines.length !== items.length) continue // a sample product was deleted
    const customer = buyers[buyer]
    await saveSampleOrder({ number, customer, method, lines, statuses, at: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000), address: { name: customer.name, phone: customer.phone, line: 'Baneshwor, Ward 10', city: 'Kathmandu', district: 'Kathmandu' } })
    count.orders++
  }
  if (!(await Banner.exists({}))) await Banner.create({ title: 'The winter edit', text: 'Layers, knits and jackets from independent sellers across Nepal.', link: '/category/Seasonal%20Collection' })
  const ramesh = buyers[1]
  for (const coupon of [{ code: 'WELCOME10', type: 'percent', value: 10, min: 100000 }, { code: 'CLOSET200', type: 'flat', value: 20000, min: 200000, seller: shops[1]._id }]) if (!(await Coupon.exists({ code: coupon.code }))) await Coupon.create(coupon)
  for (const [buyer, n, rating, text] of [[sita, 1, 5, 'Thick fabric and true to size.'], [ramesh, 8, 4, 'Lovely weave. Delivery took three days.'], [ramesh, 5, 4, 'Warm and soft.']]) {
    const product = fixedId('ca7a10', n)
    // Fails quietly if the sample order it belongs to was changed.
    if (!(await Review.exists({ product, user: buyer._id }))) await addReview(buyer, product, { rating, text }).catch(() => {})
  }
  if (!(await Question.exists({}))) await Question.create({ product: fixedId('ca7a10', 1), seller: shops[1]._id, user: ramesh._id, name: 'Ramesh', text: 'Does it shrink after washing?', answer: 'Very little if washed cold.' })
  if (!(await Complaint.exists({}))) await Complaint.create({ user: ramesh._id, role: 'customer', from: ramesh.name, email: ramesh.email, subject: 'Late delivery', text: 'My order took longer than shown.' })
  console.log(`created  ${count.categories} categories, ${count.shops} shops, ${count.products} products, ${count.orders} orders`)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await disconnectDb()
}
