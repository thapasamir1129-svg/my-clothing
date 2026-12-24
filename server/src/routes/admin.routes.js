import { Router } from 'express'
import * as admin from '../controllers/admin.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import * as c from '../validators/catalog.validators.js'
import * as v from '../validators/user.validators.js'

export function createAdminRoutes() {
  const routes = Router()
  routes.use(requireAuth, requireRole('admin')) // covers every address below
  routes.get('/users', validate({ query: v.listUsersQuery }), admin.getUsers)
  routes.put('/users/:id/status', validate({ params: v.userParams, body: v.statusBody }), admin.putUserStatus)

  routes.get('/sellers', admin.getSellers)
  routes.put('/sellers/:id/status', validate({ params: c.idParams, body: c.reviewBody }), admin.putSellerStatus)

  routes.get('/products', validate({ query: c.pageQuery }), admin.getProducts)
  routes.patch('/products/:id', validate({ params: c.idParams, body: c.productChanges }), admin.patchProduct)
  routes.put('/products/:id/hidden', validate({ params: c.idParams, body: c.hiddenBody }), admin.putProductHidden)
  routes.delete('/products/:id', validate({ params: c.idParams }), admin.deleteProduct)

  routes.post('/categories', validate({ body: c.categoryBody }), admin.postCategory)
  routes.delete('/categories/:id', validate({ params: c.idParams }), admin.deleteCategory)
  return routes
}
