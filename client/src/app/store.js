import { configureStore } from '@reduxjs/toolkit'
import auth from '../features/auth/authSlice.js'
import catalog from '../features/catalog/catalogSlice.js'
import ui from '../features/ui/uiSlice.js'

export const createStore = () => configureStore({ reducer: { auth, catalog, ui } })
export const store = createStore()
