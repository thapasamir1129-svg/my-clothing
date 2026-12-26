import { useState } from 'react'
import { Pager } from '../components/ui.jsx'
import { useApi } from './useApi.js'

// One page of a list. Changing a filter goes back to page 1. Pass null as the path to ask for nothing.
export function usePaged(path, filters = {}) {
  const key = JSON.stringify(filters)
  const [at, setAt] = useState({ key, page: 1 })
  const page = at.key === key ? at.page : 1
  const found = useApi(path, { ...filters, page })
  return { ...found, pager: <Pager page={page} totalPages={found.totalPages} onPage={(n) => setAt({ key, page: n })} /> }
}
