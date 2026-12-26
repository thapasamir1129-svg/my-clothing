import { useSyncExternalStore } from 'react'

// Small lists of product IDs that belong to this browser only: what was looked at and what is being compared.
function createList(key, max) {
  let ids = []
  try { ids = JSON.parse(localStorage.getItem(key)) || [] } catch { /* start empty */ }
  const listeners = new Set()
  return {
    max,
    get: () => ids,
    set: (next) => {
      ids = next.slice(0, max)
      try { localStorage.setItem(key, JSON.stringify(ids)) } catch { /* still works until the page is closed */ }
      listeners.forEach((tell) => tell())
    },
    subscribe: (tell) => { listeners.add(tell); return () => listeners.delete(tell) },
  }
}
export const recent = createList('my-clothing-recent', 8)
export const compare = createList('my-clothing-compare', 3)
export const useBrowserList = (list) => useSyncExternalStore(list.subscribe, list.get)
