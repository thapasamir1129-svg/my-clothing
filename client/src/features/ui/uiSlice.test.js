import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createStore } from '../../app/store.js'
import { bagToggled, showToast } from './uiSlice.js'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

test('a toast appears and then clears itself', () => {
  const store = createStore()
  store.dispatch(showToast('Saved.'))
  expect(store.getState().ui.toasts).toMatchObject([{ text: 'Saved.', bad: false }])
  vi.advanceTimersByTime(3500)
  expect(store.getState().ui.toasts).toEqual([])
})

test('only the three newest toasts are kept', () => {
  const store = createStore()
  for (const t of ['a', 'b', 'c', 'd']) store.dispatch(showToast(t))
  expect(store.getState().ui.toasts.map((t) => t.text)).toEqual(['b', 'c', 'd'])
})

test('the bag opens and closes', () => {
  const store = createStore()
  store.dispatch(bagToggled(true))
  expect(store.getState().ui.bagOpen).toBe(true)
  store.dispatch(bagToggled(false))
  expect(store.getState().ui.bagOpen).toBe(false)
})
