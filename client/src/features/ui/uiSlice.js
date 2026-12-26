import { createSlice, nanoid } from '@reduxjs/toolkit'

const MAX_TOASTS = 3
const TOAST_MS = 3500

// Interface state shared across pages. Nothing here is saved.
const uiSlice = createSlice({
  name: 'ui',
  initialState: { unread: 0, toasts: [], bagOpen: false },
  reducers: {
    unreadSet: (state, { payload }) => { state.unread = payload },
    toastAdded: (state, { payload }) => { state.toasts = [...state.toasts, payload].slice(-MAX_TOASTS) },
    toastRemoved: (state, { payload }) => { state.toasts = state.toasts.filter((t) => t.id !== payload) },
    bagToggled: (state, { payload }) => { state.bagOpen = payload },
  },
})

export const { unreadSet, toastAdded, toastRemoved, bagToggled } = uiSlice.actions
export default uiSlice.reducer

export const showToast = (text, bad = false) => (dispatch) => {
  const id = nanoid()
  dispatch(toastAdded({ id, text, bad }))
  setTimeout(() => dispatch(toastRemoved(id)), TOAST_MS)
}
