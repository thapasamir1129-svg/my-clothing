import axios from 'axios'
import { untilAwake } from './waking.js'

// The API is on the same address as the site (Vite forwards /api in development, Vercel in production),
// so login cookies are first-party.
export const api = axios.create({ baseURL: '/api/v1', withCredentials: true, timeout: 20000 })

// Every failed request becomes one shape, whatever went wrong.
export function toApiError(error) {
  const { response } = error
  const body = response?.data?.error
  return Object.assign(new Error(body?.message || (response ? 'Something went wrong. Please try again.' : 'Cannot reach the server. Check your connection.')), {
    status: response?.status || 0,
    code: body?.code || (response ? 'UNKNOWN' : 'NETWORK'),
    fields: body?.fields || {},
  })
}

let refreshing = null
let onSessionEnded = () => {}
export const whenSessionEnds = (action) => { onSessionEnded = action }

// Logins last 15 minutes and are renewed quietly: when a request is refused, renew once and repeat it.
// Requests that fail together share one renewal.
api.interceptors.response.use((response) => response.data, async (error) => {
  // When a picture was asked for, the error arrives as a file too.
  if (error.response?.data instanceof Blob) error.response.data = await error.response.data.text().then(JSON.parse).catch(() => null)
  const failure = toApiError(error)
  if (failure.code !== 'NOT_SIGNED_IN' || error.config.retried) throw failure
  refreshing ??= api.post('/auth/refresh').finally(() => { refreshing = null })
  try {
    await refreshing
  } catch (e) {
    if (e.status === 401) onSessionEnded()
    throw e.status === 401 ? failure : e
  }
  return api({ ...error.config, retried: true })
})

// Only reading waits for a sleeping server. post, put, patch and delete are sent once, so nothing is ever ordered twice.
const getOnce = api.get
api.get = (url, config) => untilAwake((timeout) => getOnce(url, { timeout, ...config }))
