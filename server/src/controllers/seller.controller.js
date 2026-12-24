import * as products from '../services/product.service.js'
import * as sellers from '../services/seller.service.js'
import { signUpload } from '../services/upload.service.js'

const config = (req) => req.app.get('config')
const mine = (req) => ({ seller: req.shop._id }) // every product query below is limited to this shop

export const apply = async (req, res) => res.status(201).json({ data: (await sellers.applyForShop(req.user._id, req.valid.body)).toPrivate() })
export const getShop = async (req, res) => res.json({ data: (await sellers.findShop(req.user._id))?.toPrivate() ?? null })
export const patchShop = async (req, res) => res.json({ data: (await sellers.updateShop(req.shop, req.valid.body)).toPrivate() })
export const resubmit = async (req, res) => res.json({ data: (await sellers.resubmitShop(req.shop, req.valid.body)).toPrivate() })

export const getProducts = async (req, res) => res.json(await products.listProducts(mine(req), req.valid.query))
export const postProduct = async (req, res) => res.status(201).json({ data: await products.createProduct(req.shop, req.valid.body, config(req)) })
export const patchProduct = async (req, res) => res.json({ data: await products.updateProduct(mine(req), req.valid.params.id, req.valid.body, config(req)) })
export const putStock = async (req, res) => res.json({ data: await products.setStock(mine(req), req.valid.params.id, req.valid.body.variants) })
export async function deleteProduct(req, res) {
  await products.deleteProduct(mine(req), req.valid.params.id)
  res.json({ data: null })
}
export const postUpload = (req, res) => res.json({ data: signUpload(req.shop._id, config(req)) })
