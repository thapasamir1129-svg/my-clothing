import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { bagToggled, showToast } from '../features/ui/uiSlice.js'
import { makeSeed, migrate } from '../data/seed.js'
import { Dialog } from '../components/Dialog.jsx'
import { me, myShop } from './actions.js'

// TEMPORARY: the browser-only demo database. Each phase moves part of it to the API, and it is deleted in Phase 9.
const KEY = 'my-clothing-db-v1'
const Context = createContext(null)
export const useStore = () => useContext(Context)

function load() {
  try {
    return migrate(JSON.parse(localStorage.getItem(KEY)))
  } catch {
    return makeSeed()
  }
}

export function StoreProvider({ children }) {
  const [db, setDb] = useState(load)
  const ref = useRef(db)
  const dispatch = useDispatch()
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

  // Applies a change to a copy of the database. If the change throws, nothing is saved.
  const run = useCallback((change, success) => {
    const draft = structuredClone(ref.current)
    let result
    try {
      result = change(draft)
    } catch (e) {
      toast(e.message, true)
      return false
    }
    ref.current = draft
    setDb(draft)
    try { localStorage.setItem(KEY, JSON.stringify(draft)) } catch { toast('Browser storage is full or blocked. This change will be lost on reload.', true) }
    if (success) toast(success)
    return result ?? true
  }, [toast])

  const reset = () => run((d) => { Object.assign(d, makeSeed()) }, 'Demo data restored.')
  const confirm = (message, onYes) => setDialog({ message, onYes })

  return (
    <Context.Provider value={{ db, run, toast, confirm, reset, bagOpen, setBagOpen, user: me(db), shop: myShop(db) }}>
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
