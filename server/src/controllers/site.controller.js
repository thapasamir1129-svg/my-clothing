import * as complaints from '../services/complaint.service.js'
import * as site from '../services/site.service.js'

export const getSite = async (req, res) => res.json({ data: await site.getSite(req.app.get('config')) })
export async function postSubscriber(req, res) {
  await site.subscribe(req.valid.body.email)
  res.status(201).json({ data: null })
}
export const postContact = async (req, res) => res.status(201).json({ data: await complaints.sendAsVisitor(req.valid.body) })
export const postComplaint = async (req, res) => res.status(201).json({ data: await complaints.sendAsUser(req.user, req.valid.body) })
export const getComplaints = async (req, res) => res.json({ data: await complaints.listOwn(req.user._id) })
