import { z } from 'zod'

export const listUsersQuery = z.object({
  role: z.enum(['customer', 'seller']).default('customer'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})
export const userParams = z.object({ id: z.string().regex(/^[0-9a-f]{24}$/i, 'This is not a valid ID.') })
export const statusBody = z.object({ status: z.enum(['active', 'suspended']) })
