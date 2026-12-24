import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useLocation } from 'react-router-dom'
import { api } from '../../api/client.js'
import { unreadSet } from '../ui/uiSlice.js'

// How many notifications are unread. Asked again on every new page, and once a minute.
export function useUnread() {
  const user = useSelector((s) => s.auth.user?.id)
  const unread = useSelector((s) => s.ui.unread)
  const dispatch = useDispatch()
  const { pathname } = useLocation()
  useEffect(() => {
    if (!user) { dispatch(unreadSet(0)); return }
    let current = true
    const ask = () => api.get('/notifications/unread').then(({ data }) => { if (current) dispatch(unreadSet(data.unread)) }, () => {})
    ask()
    const timer = setInterval(ask, 60_000)
    return () => { current = false; clearInterval(timer) }
  }, [user, pathname, dispatch])
  return user ? unread : 0
}
