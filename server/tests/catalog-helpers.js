import { beforeEach } from 'vitest'
import { Category } from '../src/models/Category.js'
import { Product } from '../src/models/Product.js'
import { Seller } from '../src/models/Seller.js'
import { Commission } from '../src/models/Commission.js'
import { Order } from '../src/models/Order.js'
import { Payout } from '../src/models/Payout.js'
import { SubOrder } from '../src/models/SubOrder.js'
import { PARTS } from '../src/services/product.service.js'
import { saveSampleOrder } from '../scripts/sample-orders.js'
import { User } from '../src/models/User.js'
import { useAuthApp } from './auth-helpers.js'

export const S = '/api/v1/seller'
export const ADMIN = '/api/v1/admin'
export const application = {
  shopName: 'Thread House', address: 'Patan', type: 'Boutique', description: 'Clothes', pan: '123456789',
  bank: { bankName: 'Test Bank', holder: 'Sita', account: '1234567890' },
}

export function useCatalogApp() {
  const ctx = useAuthApp()
  beforeEach(async () => {
    await Promise.all([Category, Product, Seller].map((m) => m.init()))
    await Promise.all([Category, Product, Seller].map((m) => m.deleteMany()))
    ctx.app.get('config').cloudinary = { cloudName: 'demo', apiKey: 'key', apiSecret: 'secret' }
    ctx.men = await Category.create({ name: 'Men', slug: 'men' })
    ctx.tees = await Category.create({ name: 'Tees', slug: 'tees', parent: ctx.men._id })
    ctx.tee = {
      name: 'Plain tee', brand: 'Himal', description: 'Soft', sku: 'tee-1', category: ctx.men.id, subcategory: ctx.tees.id, gender: 'Men', price: 100000,
      variants: [{ color: 'Black', size: 'M', stock: 3 }, { color: 'White', size: 'L', stock: 0 }], fabric: 'Cotton', returns: '7 days', shipping: '2 days',
    }
  })
  ctx.admin = async () => {
    const made = await ctx.signUp({ email: 'boss@shop.test' })
    await User.updateOne({ _id: made.user.id }, { role: 'admin' })
    return made.agent
  }
  ctx.shop = async (email = 'seller@shop.test', status = 'approved') => {
    const { agent, user } = await ctx.signUp({ email, role: 'seller' })
    const { body } = await agent.post(`${S}/apply`).send(application).expect(201)
    await Seller.updateOne({ _id: body.data.id }, { status })
    return { agent, user, id: body.data.id, add: async (changes) => (await agent.post(`${S}/products`).send({ ...ctx.tee, ...changes }).expect(201)).body.data }
  }
  return ctx
}

// Adds ctx.order([[product, qty], ...], options), which saves an order for those products.
export function useOrderApp() {
  const ctx = useCatalogApp()
  const models = [Order, SubOrder, Commission, Payout]
  let next
  beforeEach(async () => {
    next = 1
    await Promise.all(models.map((m) => m.init()))
    await Promise.all(models.map((m) => m.deleteMany()))
  })
  ctx.order = async (items, options) => {
    const lines = await Promise.all(items.map(async ([p, qty]) => ({ product: await Product.findById(p.id).populate(PARTS), variant: p.variants[0].id, qty })))
    return saveSampleOrder({ number: `MC-${next++}`, customer: { _id: null, email: 'buyer@shop.test' }, address: { name: 'Buyer', phone: '9811111111', line: 'Ward 1', city: 'Patan', district: 'Lalitpur' }, lines, ...options })
  }
  return ctx
}
