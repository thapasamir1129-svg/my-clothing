import { Router } from 'express'
import * as admin from '../controllers/admin.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import * as v from '../validators/user.validators.js'

export function createAdminRoutes() {
  const routes = Router()
  routes.use(requireAuth, requireRole('admin')) // covers every address below
  routes.get('/users', validate({ query: v.listUsersQuery }), admin.getUsers)
  routes.put('/users/:id/status', validate({ params: v.userParams, body: v.statusBody }), admin.putUserStatus)
  return routes
}
