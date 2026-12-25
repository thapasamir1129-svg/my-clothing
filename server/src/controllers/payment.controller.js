import * as payments from '../services/payment.service.js'

const config = (req) => req.app.get('config')
export const postStart = async (req, res) => res.status(201).json({ data: await payments.startPayment({ customer: req.user._id }, req.valid.body, config(req)) })
export const postGuestStart = async (req, res) => {
  const { phone, ...body } = req.valid.body
  res.status(201).json({ data: await payments.startPayment({ 'address.phone': phone }, body, config(req)) })
}
export const postCheck = async (req, res) => res.json({ data: await payments.checkPayment(req.valid.params.key, config(req)) })
