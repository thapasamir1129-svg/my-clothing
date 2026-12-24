import { createSlice } from '@reduxjs/toolkit'
import { api } from '../../api/client.js'

// TEMPORARY SHAPE: loads the whole catalogue at once, because cart and checkout still run in the browser.
// Phase 6 switches the shop pages to the server's search and pages.
const catalogSlice = createSlice({
  name: 'catalog',
  initialState: { status: 'loading', data: null },
  reducers: {
    catalogLoaded: (state, { payload }) => { state.status = 'ready'; state.data = payload },
    catalogStale: (state) => { state.status = 'loading' }, // someone else signed in
    catalogFailed: (state) => { state.status = 'failed' },
  },
})
export const { catalogLoaded, catalogStale, catalogFailed } = catalogSlice.actions
export default catalogSlice.reducer

const title = (s) => s[0].toUpperCase() + s.slice(1)
const rupees = (paisa) => paisa / 100
const day = (iso) => iso.slice(0, 10)

// Server shapes to the ones the pages use.
export const toProduct = (p) => ({
  id: p.id, slug: p.slug, sellerId: p.seller.id, name: p.name, brand: p.brand, description: p.description, gender: p.gender, sku: p.sku,
  category: p.category?.name || 'Removed', sub: p.subcategory?.name || 'Removed', categoryId: p.category?.id, subId: p.subcategory?.id,
  price: rupees(p.price), discountPrice: p.discountPrice ? rupees(p.discountPrice) : 0,
  stock: p.stock, variants: p.variants, colors: [...new Set(p.variants.map((v) => v.color))], sizes: [...new Set(p.variants.map((v) => v.size))],
  images: p.images.map((i) => i.url), imageIds: p.images.map((i) => i.publicId),
  fabric: p.fabric, care: p.care, fit: p.fit, returns: p.returns, shipping: p.shipping,
  flash: p.flash, active: !p.hidden, listed: p.listed, sold: p.sold, views: p.views, added: day(p.createdAt),
})
export const toShop = ({ status, createdAt, ...s }) => ({ ...s, ...(status && { status: title(status), date: day(createdAt) }) })

async function allPages(path) {
  const all = []
  for (let page = 1, pages = 1; page <= pages; page++) {
    const { data, totalPages } = await api.get(path, { params: { page, limit: 100 } })
    all.push(...data)
    pages = totalPages
  }
  return all
}

let latest = 0
// Sellers also get their own hidden products, and admins get everything.
export const loadCatalog = () => async (dispatch, getState) => {
  const request = ++latest
  const role = getState().auth.user?.role
  try {
    const [categories, products, own, shop, shops] = await Promise.all([
      api.get('/categories'),
      allPages(role === 'admin' ? '/admin/products' : '/products'),
      role === 'seller' ? allPages('/seller/products').catch((e) => { if (e.status === 403) return []; throw e }) : [], // 403: not approved yet
      role === 'seller' ? api.get('/seller/shop') : null,
      role === 'admin' ? api.get('/admin/sellers') : null,
    ])
    if (request !== latest) return // a newer load has started
    const everything = new Map([...products, ...own].map((p) => [p.id, p]))
    const sellers = new Map([...everything.values()].map((p) => [p.seller.id, toShop(p.seller)]))
    if (shop?.data) sellers.set(shop.data.id, { ...toShop(shop.data), mine: true })
    for (const s of shops?.data || []) sellers.set(s.id, toShop(s))
    dispatch(catalogLoaded({
      categories: categories.data.map((c) => ({ id: c.id, name: c.name, subs: c.subs.map((s) => s.name), subIds: Object.fromEntries(c.subs.map((s) => [s.name, s.id])) })),
      products: [...everything.values()].map(toProduct),
      sellers: [...sellers.values()],
    }))
  } catch {
    if (request === latest) dispatch(catalogFailed())
  }
}
