import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { startOver } from '../api/waking.js'

// Reads from the server. While new parameters load, the previous answer stays on screen.
// Pass null as the path to ask for nothing.
export function useApi(path, params) {
  const key = path ? JSON.stringify([path, params]) : ''
  const [state, setState] = useState({})
  const [tries, setTries] = useState(0)
  const [reloading, setReloading] = useState(false)
  useEffect(() => {
    if (!key) return
    let current = true // an answer that arrives after the parameters changed is ignored
    const [url, query] = JSON.parse(key)
    api.get(url, { params: query }).then(
      (result) => { if (current) { setState({ key, result }); setReloading(false) } },
      (error) => { if (current) { setState({ key, error }); setReloading(false) } },
    )
    return () => { current = false }
  }, [key, tries])
  const loading = !!key && state.key !== key
  const retry = () => { startOver(); setState({}); setTries((n) => n + 1) }
  const reload = () => { setReloading(true); setTries((n) => n + 1) } // asks again, keeping the current answer on screen
  return { ...(key ? state.result : null), loading, error: loading ? null : state.error, retry, reload, reloading }
}

// The value, once it has stopped changing.
export function useSettled(value, ms = 250) {
  const [settled, setSettled] = useState(value)
  useEffect(() => { const timer = setTimeout(() => setSettled(value), ms); return () => clearTimeout(timer) }, [value, ms])
  return settled
}
