import { useDispatch } from 'react-redux'
import { api } from '../../api/client.js'
import { useStore } from '../../store/store.jsx'
import { loadCatalog } from './catalogSlice.js'

// Sends a change to the server, then loads the catalogue again. Resolves to false if it failed.
export function useCatalogActions() {
  const { attempt, user } = useStore()
  const dispatch = useDispatch()
  const base = user?.role === 'admin' ? '/admin' : '/seller'
  const send = (request, message, form) => attempt(async () => {
    const result = await request()
    await dispatch(loadCatalog())
    return result
  }, message, form)
  return {
    send,
    saveProduct: (id, changes, message, form) => send(() => (id ? api.patch(`${base}/products/${id}`, changes) : api.post(`${base}/products`, changes)), message, form),
    removeProduct: (id) => send(() => api.delete(`${base}/products/${id}`), 'Product deleted.'),
  }
}
