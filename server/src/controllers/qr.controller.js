import * as qr from '../services/qr.service.js'
import { ApiError } from '../utils/ApiError.js'

const send = (res, image, cache) => res.set('Cache-Control', cache).type(image.type).send(image.data)

// Switched off, shops can still remove a saved QR, and orders already placed with QR can still be finished.
export const putQr = async (req, res) => {
  if (!req.app.get('config').qrEnabled) throw new ApiError(403, 'QR_OFF', 'QR payments are switched off for now.')
  res.json({ data: (await qr.saveQr(req.shop, req.valid.body)).toPrivate() })
}
export const deleteQr = async (req, res) => res.json({ data: (await qr.removeQr(req.shop)).toPrivate() })
export const getQrImage = async (req, res) => send(res, await qr.getQrImage(req.valid.params.id), 'public, max-age=3600')
export const getProofImage = async (req, res) => send(res, await qr.getProofImage(req.user, req.valid.params.id), 'private, no-store')

export const postProof = async (req, res) => {
  const { number, id: part } = req.valid.params
  res.status(201).json({ data: await qr.submitProof({ customer: req.user._id }, { ...req.valid.body, number, part }) })
}
// Orders of signed-in customers are left out: for those, knowing the phone number is not enough.
export const postGuestProof = async (req, res) => {
  const { phone, ...body } = req.valid.body
  res.status(201).json({ data: await qr.submitProof({ customer: null, 'address.phone': phone }, body) })
}
export const putDecision = async (req, res) => res.json({ data: await qr.decideProof(req.shop, req.valid.params.number, req.valid.body, req.app.get('config')) })
