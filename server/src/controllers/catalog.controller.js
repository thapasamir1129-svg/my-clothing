import * as categories from '../services/category.service.js'
import * as products from '../services/product.service.js'
import * as search from '../services/search.service.js'
import { listOpenShops } from '../services/seller.service.js'

export const getCategories = async (req, res) => res.json({ data: await categories.getCategoryTree() })
export const getProducts = async (req, res) => res.json(await search.searchProducts(req.valid.query))
export const getProduct = async (req, res) => res.json({ data: await products.getListedProduct(req.valid.params.slug) })
export const getFilters = async (req, res) => res.json({ data: await search.getFilters(req.valid.query) })
export const getHome = async (req, res) => res.json({ data: await search.getHome() })
export const getShops = async (req, res) => res.json({ data: (await listOpenShops()).map((s) => s.toPublic()) })
