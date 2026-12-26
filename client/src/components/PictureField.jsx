import { useState } from 'react'
import { readPicture } from '../lib/picture.js'

// Chooses one picture and shows it. onChange gets the picture as text, or '' while there is none.
export default function PictureField({ label, value, error, onChange }) {
  const [problem, setProblem] = useState('')
  const choose = async (e) => {
    const file = e.target.files[0]
    setProblem('')
    if (!file) return onChange('')
    try { onChange(await readPicture(file)) } catch (err) { e.target.value = ''; onChange(''); setProblem(err.message) }
  }
  const message = problem || error
  return (
    <div>
      <label className="block text-sm font-medium">{label}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="input mt-1" aria-invalid={!!message} onChange={choose} /></label>
      {message && <span role="alert" className="mt-1 block text-xs text-red-700">{message}</span>}
      {value && <img src={value} alt="The picture you chose" className="mt-2 max-h-48 rounded-lg border border-ink/10" />}
    </div>
  )
}
