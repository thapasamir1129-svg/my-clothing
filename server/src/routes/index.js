import { Router } from 'express'
import { getHealth } from '../controllers/health.controller.js'
import { createAdminRoutes } from './admin.routes.js'
import { createAuthRoutes } from './auth.routes.js'

export function createRoutes() {
  const routes = Router()
  routes.get('/health', getHealth)
  routes.use('/auth', createAuthRoutes())
  routes.use('/admin', createAdminRoutes())
  return routes
}
