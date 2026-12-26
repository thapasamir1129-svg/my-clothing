import request from 'supertest'
import { expect, test } from 'vitest'
import { createRoutes } from '../src/routes/index.js'
import { createAdminRoutes } from '../src/routes/admin.routes.js'
import { createAuthRoutes } from '../src/routes/auth.routes.js'
import { createCheckoutRoutes } from '../src/routes/checkout.routes.js'
import { createCustomerRoutes } from '../src/routes/customer.routes.js'
import { createPaymentRoutes } from '../src/routes/payment.routes.js'
import { createSellerRoutes } from '../src/routes/seller.routes.js'
import { createSiteRoutes } from '../src/routes/site.routes.js'
import { useCatalogApp } from './catalog-helpers.js'

// Every address of the server is read from the routers, so a new one without a login check fails here
// until it is added to this list on purpose.
const PUBLIC = `
  GET /health, GET /home, GET /shops, GET /shops/qr/:id, GET /categories, GET /products, GET /products/filters, GET /products/:slug, GET /products/:id/opinions,
  POST /auth/register, POST /auth/login, POST /auth/refresh, POST /auth/logout, POST /auth/forgot-password, POST /auth/reset-password, GET /auth/me,
  GET /site, POST /newsletter, POST /contact,
  POST /checkout/quote, POST /orders/guest, POST /orders/track, POST /orders/guest/proof, POST /payments/start/guest, POST /payments/:key/check
`.split(',').map((s) => s.trim())
const ANY_ACCOUNT = ['PATCH /auth/me', 'PUT /auth/password', 'GET /complaints', 'POST /complaints', 'GET /notifications', 'GET /notifications/unread', 'PUT /notifications/read', 'GET /proofs/:id/image']

const read = (router, prefix = '') => router.stack.filter((layer) => layer.route).flatMap(({ route }) => Object.keys(route.methods).map((m) => `${m.toUpperCase()} ${prefix}${route.path}`))
const all = [
  ...read(createRoutes()), ...read(createAuthRoutes(), '/auth'), ...read(createSellerRoutes(), '/seller'), ...read(createAdminRoutes(), '/admin'),
  ...read(createPaymentRoutes(), '/payments'), ...read(createSiteRoutes()), ...read(createCheckoutRoutes()), ...read(createCustomerRoutes()),
]
const locked = all.filter((address) => !PUBLIC.includes(address))
const customerOnly = locked.filter((address) => !ANY_ACCOUNT.includes(address) && !/ \/(admin|seller)\//.test(address))

const ctx = useCatalogApp()
// The status of each address that does not answer as expected.
async function wrong(agent, addresses, expected) {
  const found = []
  for (const address of addresses) {
    const [method, path] = address.split(' ')
    const { status } = await agent[method.toLowerCase()](`/api/v1${path.replace(/:\w+/g, '64b000000000000000000000')}`)
    if (status !== expected) found.push(`${address}: ${status}`)
  }
  return found
}

test('the lists above match the real addresses', () => {
  expect(all.length).toBeGreaterThan(100)
  expect([...PUBLIC, ...ANY_ACCOUNT].filter((address) => !all.includes(address))).toEqual([])
})

test('without a login, only the public addresses answer', async () => {
  expect(await wrong(request(ctx.app), locked, 401)).toEqual([])
})

test('customers and sellers cannot use admin addresses', async () => {
  const admin = locked.filter((address) => address.includes(' /admin/'))
  expect(admin.length).toBeGreaterThan(30)
  for (const role of ['customer', 'seller']) expect(await wrong((await ctx.signUp({ email: `${role}@shop.test`, role })).agent, admin, 403)).toEqual([])
})

test('customers and admins cannot use seller addresses', async () => {
  const seller = locked.filter((address) => address.includes(' /seller/'))
  expect(seller.length).toBeGreaterThan(20)
  for (const agent of [(await ctx.signUp()).agent, await ctx.admin()]) expect(await wrong(agent, seller, 403)).toEqual([])
})

test('sellers and admins cannot use customer addresses', async () => {
  expect(customerOnly.length).toBeGreaterThan(15)
  for (const agent of [(await ctx.signUp({ role: 'seller' })).agent, await ctx.admin()]) expect(await wrong(agent, customerOnly, 403)).toEqual([])
})

test('a shop that is not approved can only see and send its application', async () => {
  const { agent } = await ctx.shop('new@shop.test', 'pending')
  const own = ['POST /seller/apply', 'GET /seller/shop', 'POST /seller/resubmit']
  expect(await wrong(agent, locked.filter((address) => address.includes(' /seller/') && !own.includes(address)), 403)).toEqual([])
})
