import { useState } from 'react'
import { Modal } from './ui.jsx'

// Asks for one piece of text before an action, such as a reason or a transfer reference.
// onSend(text) resolves to false if it failed, and then the window stays open.
export default function AskModal({ title, text, label, button, danger, onSend, onClose }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (!value.trim()) return setError('This field is required.')
    setBusy(true)
    if ((await onSend(value.trim())) === false) setBusy(false)
    else onClose()
  }
  return (
    <Modal title={title} onClose={onClose}>
      <form noValidate onSubmit={submit} className="space-y-3">
        {text && <p className="text-sm text-ink/70">{text}</p>}
        <label className="block text-sm font-medium">{label}
          <input className="input mt-1" maxLength={300} value={value} aria-invalid={!!error} onChange={(e) => { setValue(e.target.value); setError('') }} /></label>
        {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
        <button disabled={busy} className={`btn ${danger ? 'btn-danger' : 'btn-dark'}`}>{button}</button>
      </form>
    </Modal>
  )
}
