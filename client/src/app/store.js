import { configureStore } from '@reduxjs/toolkit'
import auth from '../features/auth/authSlice.js'
import catalog from '../features/catalog/catalogSlice.js'
import shopping from '../features/shopping/shoppingSlice.js'
import ui from '../features/ui/uiSlice.js'

export const createStore = () => configureStore({ reducer: { auth, catalog, shopping, ui } })
export const store = createStore()
