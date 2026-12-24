import { createSlice, nanoid } from '@reduxjs/toolkit'

const MAX_TOASTS = 3
const TOAST_MS = 3500

// Interface state shared across pages. Nothing here is saved.
const uiSlice = createSlice({
  name: 'ui',
  initialState: { toasts: [], bagOpen: false },
  reducers: {
    toastAdded: (state, { payload }) => { state.toasts = [...state.toasts, payload].slice(-MAX_TOASTS) },
    toastRemoved: (state, { payload }) => { state.toasts = state.toasts.filter((t) => t.id !== payload) },
    bagToggled: (state, { payload }) => { state.bagOpen = payload },
  },
})

export const { toastAdded, toastRemoved, bagToggled } = uiSlice.actions
export default uiSlice.reducer

export const showToast = (text, bad = false) => (dispatch) => {
  const id = nanoid()
  dispatch(toastAdded({ id, text, bad }))
  setTimeout(() => dispatch(toastRemoved(id)), TOAST_MS)
}
