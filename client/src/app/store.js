import { configureStore } from '@reduxjs/toolkit'
import ui from '../features/ui/uiSlice.js'

export const createStore = () => configureStore({ reducer: { ui } })
export const store = createStore()
