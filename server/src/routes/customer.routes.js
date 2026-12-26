import { Router } from 'express'
import * as customer from '../controllers/customer.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { idParams } from '../validators/catalog.validators.js'
import * as v from '../validators/customer.validators.js'

export function createCustomerRoutes() {
  const routes = Router()
  routes.use(['/cart', '/wishlist', '/addresses'], requireAuth, requireRole('customer'))

  routes.get('/cart', customer.getCart)
  routes.delete('/cart', customer.deleteCart)
  routes.post('/cart/merge', validate({ body: v.mergeBody }), customer.mergeCart)
  routes.post('/cart/items', validate({ body: v.itemBody }), customer.postItem)
  routes.put('/cart/items/:variant', validate({ params: v.variantParams, body: v.qtyBody }), customer.putItem)

  routes.get('/wishlist', customer.getWishlist)
  routes.put('/wishlist/:product', validate({ params: v.productParams }), customer.putWish)
  routes.delete('/wishlist/:product', validate({ params: v.productParams }), customer.deleteWish)

  routes.get('/addresses', customer.getAddresses)
  routes.post('/addresses', validate({ body: v.addressBody }), customer.postAddress)
  routes.put('/addresses/:id', validate({ params: idParams, body: v.addressBody }), customer.putAddress)
  routes.delete('/addresses/:id', validate({ params: idParams }), customer.deleteAddress)
  return routes
}
