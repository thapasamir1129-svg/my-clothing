import axios from 'axios'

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

api.interceptors.response.use((response) => response.data, (error) => Promise.reject(toApiError(error)))
