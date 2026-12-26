import { Router } from 'express'
import * as catalog from '../controllers/catalog.controller.js'
import { getHealth } from '../controllers/health.controller.js'
import { getQrImage } from '../controllers/qr.controller.js'
import { createAdminRoutes } from './admin.routes.js'
import { createAuthRoutes } from './auth.routes.js'
import { createCustomerRoutes } from './customer.routes.js'
import { createCheckoutRoutes } from './checkout.routes.js'
import { createPaymentRoutes } from './payment.routes.js'
import { createSiteRoutes } from './site.routes.js'
import { createSellerRoutes } from './seller.routes.js'
import { validate } from '../middleware/validate.js'
import { productQuery, slugParams } from '../validators/catalog.validators.js'
import { imageParams } from '../validators/qr.validators.js'

export function createRoutes() {
  const routes = Router()
  routes.get('/health', getHealth)
  routes.use('/auth', createAuthRoutes())
  routes.use('/seller', createSellerRoutes())
  routes.use('/admin', createAdminRoutes())
  routes.use('/payments', createPaymentRoutes())
  routes.use(createSiteRoutes())
  routes.use(createCheckoutRoutes())
  routes.use(createCustomerRoutes())
  routes.get('/home', catalog.getHome)
  routes.get('/shops', catalog.getShops)
  routes.get('/shops/qr/:id', validate({ params: imageParams }), getQrImage)
  routes.get('/categories', catalog.getCategories)
  routes.get('/products', validate({ query: productQuery }), catalog.getProducts)
  routes.get('/products/filters', validate({ query: productQuery }), catalog.getFilters)
  routes.get('/products/:slug', validate({ params: slugParams }), catalog.getProduct)
  return routes
}
