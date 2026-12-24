import { z } from 'zod'
import { pageQuery } from './catalog.validators.js'

export const ordersQuery = pageQuery.extend({ show: z.enum(['active', 'history', 'all']).default('all') })
export const numberParams = z.object({ number: z.string().trim().toUpperCase().regex(/^MC-\d{1,12}$/, 'Not a valid order number.') })
export const sellerStepBody = z.object({ status: z.enum(['accepted', 'rejected', 'processing', 'shipped', 'delivered']) })
