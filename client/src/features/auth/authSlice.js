import { createSlice } from '@reduxjs/toolkit'
import { api } from '../../api/client.js'

// user is null for guests. ready becomes true once the server has said who is signed in.
const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, ready: false },
  reducers: {
    userSet: (state, { payload }) => { state.user = payload; state.ready = true },
  },
})

export const { userSet } = authSlice.actions
export default authSlice.reducer

const signInWith = (path) => (values) => async (dispatch) => {
  const { data } = await api.post(path, values)
  dispatch(userSet(data))
  return data
}
export const login = signInWith('/auth/login')
export const register = signInWith('/auth/register')

export const loadUser = () => async (dispatch) => {
  try {
    dispatch(userSet((await api.get('/auth/me')).data))
  } catch {
    dispatch(userSet(null)) // the shop still works for guests when the server cannot be reached
  }
}

export const logout = () => async (dispatch) => {
  await api.post('/auth/logout')
  dispatch(userSet(null))
}

export const updateProfile = (values) => async (dispatch) => {
  dispatch(userSet((await api.patch('/auth/me', values)).data))
}

export const changePassword = (values) => () => api.put('/auth/password', values)
export const requestReset = (values) => () => api.post('/auth/forgot-password', values)
export const resetPassword = (values) => async (dispatch) => {
  await api.post('/auth/reset-password', values)
  dispatch(userSet(null))
}
