import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { logout } from '../features/auth/authSlice.js'
import { catalogStale, EMPTY_CATALOG, loadCatalog } from '../features/catalog/catalogSlice.js'
import { bagToggled, showToast } from '../features/ui/uiSlice.js'
import { Dialog } from '../components/Dialog.jsx'
import { loadShopping, ownerOf } from '../features/shopping/shoppingSlice.js'
import { finalPrice } from '../lib/utils.js'

const Context = createContext(null)
export const useStore = () => useContext(Context)

// Older versions kept a whole demo shop in the browser. Everything is on the server now.
try { localStorage.removeItem('my-clothing-db-v1') } catch { /* storage is blocked, so there is nothing to clear */ }

// What most pages need: who is signed in, the catalogue, the bag, messages and questions such as "Delete this?".
export function StoreProvider({ children }) {
  const dispatch = useDispatch()
  const { user: account, ready } = useSelector((s) => s.auth)
  const { toasts, bagOpen } = useSelector((s) => s.ui)
  const [dialog, setDialog] = useState(null)
  const toastBox = useRef(null)

  // Re-opening the popover keeps messages above any open dialog.
  useEffect(() => {
    const box = toastBox.current
    if (!box?.showPopover) return
    if (box.matches(':popover-open')) box.hidePopover()
    if (toasts.length) box.showPopover()
  }, [toasts])

  const toast = useCallback((text, bad) => dispatch(showToast(text, bad)), [dispatch])
  const setBagOpen = useCallback((open) => dispatch(bagToggled(open)), [dispatch])

  // Load the catalogue once we know who is signed in, and again when that changes.
  const { status, data } = useSelector((s) => s.catalog)
  useEffect(() => { if (ready) { dispatch(catalogStale()); dispatch(loadCatalog()) } }, [ready, account?.id, dispatch])
  const catalog = data || EMPTY_CATALOG
  const catalogStatus = data ? 'ready' : status

  // Load the bag, wishlist and addresses.
  const shopping = useSelector((s) => s.shopping)
  const owner = useSelector(ownerOf)
  const loadBag = useCallback(() => dispatch(loadShopping()).catch((e) => toast(e.message, true)), [dispatch, toast])
  useEffect(() => { if (ready) loadBag() }, [ready, owner, loadBag])
  const bag = useMemo(() => {
    const lines = shopping.lines.filter((l) => l.product.listed)
    return {
      ready: ready && shopping.owner === owner, error: shopping.error && { message: shopping.error }, retry: loadBag, lines,
      count: lines.reduce((n, l) => n + l.qty, 0), subtotal: lines.reduce((n, l) => n + finalPrice(l.product) * l.qty, 0),
    }
  }, [shopping, ready, owner, loadBag])

  // Runs a server request. Shows its error in the form and as a message, and returns false if it failed.
  const attempt = useCallback(async (request, success, form) => {
    try {
      const result = await request()
      if (success) toast(success)
      return result ?? true
    } catch (e) {
      form?.setErrors(e.fields || {})
      toast(e.message, true)
      return false
    }
  }, [toast])
  const logOut = () => attempt(() => dispatch(logout()), 'Logged out.')
  const confirm = (message, onYes) => setDialog({ message, onYes })

  const user = useMemo(() => account && { ...account, wishlist: shopping.wishlist, addresses: shopping.addresses }, [account, shopping.wishlist, shopping.addresses])
  const shop = (user && catalog.sellers.find((s) => s.mine)) || null

  return (
    <Context.Provider value={{ catalog, catalogStatus, user, accountReady: ready, shop, bag, bagOpen, setBagOpen, toast, confirm, attempt, logOut }}>
      {children}
      <div ref={toastBox} popover="manual" className="toasts" role="status">
        {toasts.map((t) => (
          <p key={t.id} className={`rounded-xl px-4 py-3 text-sm text-white shadow-lg ${t.bad ? 'bg-red-700' : 'bg-ink'}`}>{t.text}</p>
        ))}
      </div>
      {dialog && (
        <Dialog label={dialog.message} role="alertdialog" onClose={() => setDialog(null)} className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl p-6">
          <p className="font-medium">{dialog.message}</p>
          <div className="mt-6 flex justify-end gap-2">
            <button className="btn btn-light" onClick={() => setDialog(null)}>Cancel</button>
            <button className="btn btn-dark" onClick={() => { dialog.onYes(); setDialog(null) }}>Confirm</button>
          </div>
        </Dialog>
      )}
    </Context.Provider>
  )
}
