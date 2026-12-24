import * as categories from '../services/category.service.js'
import * as products from '../services/product.service.js'
import { listShops, reviewShop } from '../services/seller.service.js'
import { listUsers, setUserStatus } from '../services/user.service.js'

export async function getUsers(req, res) {
  res.json(await listUsers(req.valid.query))
}

export async function putUserStatus(req, res) {
  const user = await setUserStatus(req.user._id, req.valid.params.id, req.valid.body.status)
  res.json({ data: user.toPublic() })
}

const withOwner = (shop) => ({ ...shop.toPrivate(), owner: shop.user?.toPublic() ?? null })
export const getSellers = async (req, res) => res.json({ data: (await listShops()).map(withOwner) })
export const putSellerStatus = async (req, res) => res.json({ data: withOwner(await reviewShop(req.user._id, req.valid.params.id, req.valid.body)) })

export const getProducts = async (req, res) => res.json(await products.listProducts({}, req.valid.query))
export async function patchProduct(req, res) {
  const product = await products.updateProduct({}, req.valid.params.id, req.valid.body, req.app.get('config'))
  await products.recordAdmin(req.user._id, 'product.edited', product.id)
  res.json({ data: product })
}
export async function putProductHidden(req, res) {
  const product = await products.setHidden(req.valid.params.id, req.valid.body.hidden)
  await products.recordAdmin(req.user._id, product.hidden ? 'product.hidden' : 'product.shown', product.id)
  res.json({ data: product })
}
export async function deleteProduct(req, res) {
  await products.deleteProduct({}, req.valid.params.id)
  await products.recordAdmin(req.user._id, 'product.deleted', req.valid.params.id)
  res.json({ data: null })
}

export async function postCategory(req, res) {
  const { id, name, slug } = await categories.addCategory(req.valid.body)
  res.status(201).json({ data: { id, name, slug } })
}
export async function deleteCategory(req, res) {
  await categories.removeCategory(req.valid.params.id)
  res.json({ data: null })
}
