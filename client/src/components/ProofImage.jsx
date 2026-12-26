import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { useStore } from '../store/store.jsx'

// A buyer's payment screenshot. It is private, so it is loaded with the login and only when asked for.
export default function ProofImage({ id }) {
  const { attempt } = useStore()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  const show = async () => {
    setBusy(true)
    await attempt(async () => setUrl(URL.createObjectURL(await api.get(`/proofs/${id}/image`, { responseType: 'blob' }))))
    setBusy(false)
  }
  if (url) return <img src={url} alt="Payment screenshot" className="mt-2 max-h-96 rounded-lg border border-ink/10" />
  return <button type="button" className="btn btn-light btn-sm mt-2" disabled={busy} onClick={show}>View screenshot</button>
}
