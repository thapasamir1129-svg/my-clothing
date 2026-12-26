import * as checkout from '../services/checkout.service.js'
import * as orders from '../services/customer-order.service.js'
import * as notifications from '../services/notification.service.js'
import * as returns from '../services/return.service.js'
import * as reviews from '../services/review.service.js'

const config = (req) => req.app.get('config')
export const postQuote = async (req, res) => res.json({ data: await checkout.getQuote(req.valid.body, config(req)) })
export const postOrder = async (req, res) => res.status(201).json({ data: await checkout.placeOrder(req.user._id, req.valid.body, config(req)) })
export const postGuestOrder = async (req, res) => res.status(201).json({ data: await checkout.placeOrder(null, req.valid.body, config(req)) })
export const postTrack = async (req, res) => res.json({ data: await orders.trackOrder(req.valid.body) })

export const getOrders = async (req, res) => res.json(await orders.listMyOrders(req.user._id, req.valid.query))
export const getOrder = async (req, res) => res.json({ data: await orders.getMyOrder(req.user._id, req.valid.params.number) })
export const putCancelled = async (req, res) => res.json({ data: await orders.cancelMyPart(req.user._id, req.valid.params.number, req.valid.params.id) })
export const postReturn = async (req, res) => res.status(201).json({ data: await returns.requestReturn(req.user, req.valid.params.number, req.valid.params.id, req.valid.body) })
export const getReturns = async (req, res) => res.json({ data: await returns.listMyReturns(req.user._id) })

export const getOpinions = async (req, res) => res.json({ data: await reviews.getOpinions(req.valid.params.id) })
export const getMyPart = async (req, res) => res.json({ data: await reviews.getMyPart(req.user._id, req.valid.params.id) })
export const postReview = async (req, res) => res.status(201).json({ data: await reviews.addReview(req.user, req.valid.params.id, req.valid.body) })
export const postQuestion = async (req, res) => res.status(201).json({ data: await reviews.askQuestion(req.user, req.valid.params.id, req.valid.body.text) })
export async function putWaiting(req, res) {
  await reviews.joinWaitlist(req.user._id, req.valid.params.id)
  res.json({ data: null })
}

export const getNotifications = async (req, res) => res.json({ data: await notifications.listNotifications(req.user._id) })
export const getUnread = async (req, res) => res.json({ data: { unread: await notifications.countUnread(req.user._id) } })
export async function putRead(req, res) {
  await notifications.markRead(req.user._id)
  res.json({ data: null })
}
