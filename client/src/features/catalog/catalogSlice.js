import { createSlice } from '@reduxjs/toolkit'
import { api } from '../../api/client.js'

// Settings, banners, categories and shops for everyone, plus the product lists used by the seller and admin dashboards.
// Shop pages ask the server for just the products they show (lib/useApi.js).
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

// Shown until the server answers.
export const EMPTY_CATALOG = { settings: { announcement: '', supportEmail: '', feeValley: 0, feeOutside: 0, freeFrom: 0 }, banners: [], paymentMethods: ['cod'], categories: [], products: [], sellers: [] }

const title = (s) => s[0].toUpperCase() + s.slice(1)
const rupees = (paisa) => paisa / 100
const day = (iso) => iso.slice(0, 10)

// Server shapes to the ones the pages use.
export const toProduct = (p) => ({
  id: p.id, slug: p.slug, sellerId: p.seller.id, seller: p.seller, name: p.name, brand: p.brand, description: p.description, gender: p.gender, sku: p.sku,
  category: p.category?.name || 'Removed', sub: p.subcategory?.name || 'Removed', categoryId: p.category?.id, subId: p.subcategory?.id,
  price: rupees(p.price), discountPrice: p.discountPrice ? rupees(p.discountPrice) : 0,
  stock: p.stock, variants: p.variants, colors: [...new Set(p.variants.map((v) => v.color))], sizes: [...new Set(p.variants.map((v) => v.size))],
  images: p.images.map((i) => i.url), imageIds: p.images.map((i) => i.publicId),
  fabric: p.fabric, care: p.care, fit: p.fit, returns: p.returns, shipping: p.shipping,
  flash: p.flash, active: !p.hidden, listed: p.listed, sold: p.sold, views: p.views, rating: p.rating, ratingCount: p.ratingCount, added: day(p.createdAt),
})
export const toSite = ({ settings, banners, paymentMethods = ['cod'], qrEnabled = false }) => ({
  banners, paymentMethods, qrEnabled,
  settings: { ...settings, feeValley: rupees(settings.feeValley), feeOutside: rupees(settings.feeOutside), freeFrom: rupees(settings.freeFrom) },
})
export const toShop = ({ status, createdAt, ...s }) => ({ ...s, ...(status && { status: title(status), date: day(createdAt) }) })

export async function allPages(path) {
  const all = []
  for (let page = 1, pages = 1; page <= pages; page++) {
    const { data, totalPages } = await api.get(path, { params: { page, limit: 100 } })
    all.push(...data)
    pages = totalPages
  }
  return all
}

let latest = 0
export const loadCatalog = () => async (dispatch, getState) => {
  const request = ++latest
  const role = getState().auth.user?.role
  try {
    const [site, categories, shops, products, mine, all] = await Promise.all([
      api.get('/site'),
      api.get('/categories'),
      api.get('/shops'),
      role === 'admin' ? allPages('/admin/products')
        : role === 'seller' ? allPages('/seller/products').catch((e) => { if (e.status === 403) return []; throw e }) : [], // 403: not approved yet
      role === 'seller' ? api.get('/seller/shop') : null,
      role === 'admin' ? api.get('/admin/sellers') : null,
    ])
    if (request !== latest) return // a newer load has started
    const sellers = new Map(shops.data.map((s) => [s.id, toShop(s)]))
    if (mine?.data) sellers.set(mine.data.id, { ...toShop(mine.data), mine: true })
    for (const s of all?.data || []) sellers.set(s.id, toShop(s))
    dispatch(catalogLoaded({
      ...toSite(site.data),
      categories: categories.data.map((c) => ({ id: c.id, name: c.name, subs: c.subs.map((s) => s.name), subIds: Object.fromEntries(c.subs.map((s) => [s.name, s.id])) })),
      products: products.map(toProduct),
      sellers: [...sellers.values()],
    }))
  } catch {
    if (request === latest) dispatch(catalogFailed())
  }
}
