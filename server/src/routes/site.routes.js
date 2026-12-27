import { Router } from 'express'
import * as site from '../controllers/site.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { limitDemoSeller } from '../middleware/demo.js'
import { limitRequests } from '../middleware/security.js'
import { validate } from '../middleware/validate.js'
import * as v from '../validators/admin.validators.js'

const HOUR = 60 * 60 * 1000

export function createSiteRoutes() {
  const routes = Router()
  routes.get('/site', site.getSite)
  routes.post('/newsletter', limitRequests({ windowMs: HOUR, limit: 10 }), validate({ body: v.subscribeBody }), site.postSubscriber)
  // Visitors use /contact. People with an account use /complaints and can read the answers there.
  routes.post('/contact', limitRequests({ windowMs: HOUR, limit: 10 }), validate({ body: v.contactBody }), site.postContact)
  routes.get('/complaints', requireAuth, site.getComplaints)
  routes.post('/complaints', limitRequests({ windowMs: HOUR, limit: 20 }), requireAuth, limitDemoSeller, validate({ body: v.messageBody }), site.postComplaint)
  return routes
}
