import axios from 'axios'
import { api } from '../../api/client.js'

const TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_MB = 5

// The server signs the upload, then the photo goes straight from the browser to Cloudinary.
export async function uploadPhoto(file) {
  if (!TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP photo.')
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Each photo must be under ${MAX_MB} MB.`)
  const { data: { url, fields } } = await api.post('/seller/uploads')
  const form = new FormData()
  for (const [name, value] of Object.entries(fields)) form.append(name, value)
  form.append('file', file)
  try {
    const { data } = await axios.post(url, form)
    return { id: data.public_id, url: data.secure_url }
  } catch {
    throw new Error('The photo could not be uploaded. Try again.')
  }
}
