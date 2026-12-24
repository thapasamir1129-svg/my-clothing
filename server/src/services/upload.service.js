import { createHash, randomUUID } from 'node:crypto'
import { ApiError } from '../utils/ApiError.js'

const folderOf = (shopId) => `my-clothing/products/${shopId}`

// Lets a seller's browser upload one photo straight to Cloudinary. The signature fixes the folder, name,
// file types and largest size, and stops working after an hour. The secret never leaves the server.
export function signUpload(shopId, { cloudinary }, now = Date.now()) {
  if (!cloudinary) throw new ApiError(503, 'UPLOADS_OFF', 'Photo uploads are not set up yet.')
  const fields = {
    allowed_formats: 'jpg,png,webp',
    public_id: `${folderOf(shopId)}/${randomUUID()}`,
    timestamp: Math.floor(now / 1000),
    transformation: 'c_limit,h_1600,w_1600',
  }
  const text = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join('&')
  const signature = createHash('sha1').update(text + cloudinary.apiSecret).digest('hex')
  return { url: `https://api.cloudinary.com/v1_1/${cloudinary.cloudName}/image/upload`, fields: { ...fields, api_key: cloudinary.apiKey, signature } }
}

// Builds the address here, so a seller can only use photos from their own folder and never an outside link.
export function imageFromId(publicId, shopId, { cloudinary }) {
  if (!cloudinary || !publicId.startsWith(`${folderOf(shopId)}/`)) throw new ApiError(422, 'VALIDATION', 'One of the photos is not valid. Upload it again.', { images: 'Upload this photo again.' })
  return { publicId, url: `https://res.cloudinary.com/${cloudinary.cloudName}/image/upload/f_auto,q_auto/${publicId}` }
}
