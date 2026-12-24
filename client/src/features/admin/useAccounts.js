import { useEffect, useState } from 'react'
import { api } from '../../api/client.js'
import { useDispatch } from 'react-redux'
import { loadCatalog } from '../catalog/catalogSlice.js'
import { useStore } from '../../store/store.jsx'

const LIMIT = 100

// Loads customer or seller accounts from the server, and suspends or reactivates them.
export function useAccounts(role) {
  const { toast, confirm } = useStore()
  const dispatch = useDispatch()
  const [state, setState] = useState({ accounts: [], total: 0, status: 'loading' })

  useEffect(() => {
    let current = true
    api.get('/admin/users', { params: { role, limit: LIMIT } }).then(
      ({ data, total }) => current && setState({ accounts: data, total, status: 'ready' }),
      (error) => current && setState({ accounts: [], total: 0, status: 'failed', message: error.message }),
    )
    return () => { current = false }
  }, [role])

  const save = async (account, status) => {
    try {
      const { data } = await api.put(`/admin/users/${account.id}/status`, { status })
      setState((s) => ({ ...s, accounts: s.accounts.map((a) => (a.id === data.id ? { ...a, ...data } : a)) }))
      toast(`${data.name} ${status === 'active' ? 'reactivated' : 'suspended'}.`)
      if (role === 'seller') dispatch(loadCatalog()) // their products are now hidden or shown
    } catch (error) { toast(error.message, true) }
  }
  const toggle = (account) => (account.status === 'suspended'
    ? save(account, 'active')
    : confirm(`Suspend ${account.name}? They will be logged out and will not be able to log in.`, () => save(account, 'suspended')))

  return { ...state, toggle }
}
