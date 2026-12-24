import * as categories from '../services/category.service.js'
import * as products from '../services/product.service.js'

export const getCategories = async (req, res) => res.json({ data: await categories.getCategoryTree() })
export const getProducts = async (req, res) => res.json(await products.searchProducts(req.valid.query))
export const getProduct = async (req, res) => res.json({ data: await products.getListedProduct(req.valid.params.slug) })
