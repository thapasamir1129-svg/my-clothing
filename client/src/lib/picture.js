const TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_TEXT = 1_300_000 // just under 1 MB once decoded, which is what the server accepts

// Makes a chosen picture small enough to send, and returns it as text (a data URL).
export async function readPicture(file, side = 1400) {
  if (!TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP picture.')
  let bitmap
  try { bitmap = await createImageBitmap(file) } catch { throw new Error('This picture could not be read. Choose another one.') }
  for (let max = side; max >= 400; max *= 0.75) {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) })
    const c = canvas.getContext('2d')
    c.fillStyle = '#fff' // see-through parts would turn black
    c.fillRect(0, 0, canvas.width, canvas.height)
    c.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const text = canvas.toDataURL('image/jpeg', 0.9)
    if (text.length <= MAX_TEXT) return text
  }
  throw new Error('This picture is too large. Choose a smaller one.')
}
