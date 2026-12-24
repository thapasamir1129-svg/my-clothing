import React from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { whenSessionEnds } from './api/client.js'
import { store } from './app/store.js'
import { loadUser, userSet } from './features/auth/authSlice.js'
import { StoreProvider } from './store/store.jsx'
import './index.css'

whenSessionEnds(() => store.dispatch(userSet(null)))
store.dispatch(loadUser())

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <StoreProvider>
          <App />
        </StoreProvider>
      </BrowserRouter>
    </Provider>
  </React.StrictMode>,
)
