import { configureStore } from '@reduxjs/toolkit'
import auth from '../features/auth/authSlice.js'
import ui from '../features/ui/uiSlice.js'

export const createStore = () => configureStore({ reducer: { auth, ui } })
export const store = createStore()
