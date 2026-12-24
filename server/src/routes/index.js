import { Router } from 'express'
import * as catalog from '../controllers/catalog.controller.js'
import { getHealth } from '../controllers/health.controller.js'
import { createAdminRoutes } from './admin.routes.js'
import { createAuthRoutes } from './auth.routes.js'
import { createSellerRoutes } from './seller.routes.js'
import { validate } from '../middleware/validate.js'
import { productQuery, slugParams } from '../validators/catalog.validators.js'

export function createRoutes() {
  const routes = Router()
  routes.get('/health', getHealth)
  routes.use('/auth', createAuthRoutes())
  routes.use('/seller', createSellerRoutes())
  routes.use('/admin', createAdminRoutes())
  routes.get('/categories', catalog.getCategories)
  routes.get('/products', validate({ query: productQuery }), catalog.getProducts)
  routes.get('/products/:slug', validate({ params: slugParams }), catalog.getProduct)
  return routes
}
