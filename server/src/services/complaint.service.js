import { AuditLog } from '../models/AuditLog.js'
import { Complaint } from '../models/Complaint.js'
import { ApiError } from '../utils/ApiError.js'
import { logEmailError } from './email.service.js'
import { tell, tellAdmins } from './notification.service.js'
import { findShop } from './seller.service.js'

const toOwn = ({ id, subject, text, status, reply, createdAt }) => ({ id, subject, text, status, reply, createdAt })
const toFull = (c) => ({ ...toOwn(c), from: c.from, email: c.email, role: c.role })

async function save(message) {
  const saved = await Complaint.create(message)
  await tellAdmins(`New message: ${saved.subject}`, '/admin/complaints')
  return toOwn(saved)
}
export const sendAsVisitor = (message) => save({ ...message, role: 'visitor' })

// The name and email come from the account, so nobody can write in someone else's name.
export async function sendAsUser(user, { subject, text }) {
  const shop = user.role === 'seller' ? await findShop(user._id) : null
  return save({ user: user._id, role: user.role, from: shop?.shopName || user.name, email: user.email, subject, text })
}
export const listOwn = async (user) => (await Complaint.find({ user }).sort({ createdAt: -1, _id: -1 }).limit(100)).map(toOwn)

export async function listComplaints({ status, page, limit }) {
  const filter = status === 'all' ? {} : { status }
  const [found, total] = await Promise.all([Complaint.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit), Complaint.countDocuments(filter)])
  return { data: found.map(toFull), page, totalPages: Math.max(1, Math.ceil(total / limit)), total }
}

// Saves the answer, and emails it if it is new. A failed email does not lose the answer.
export async function answerComplaint(adminId, id, { reply, status }, sendEmail) {
  const complaint = await Complaint.findById(id)
  if (!complaint) throw new ApiError(404, 'NOT_FOUND', 'That message was not found.')
  const isNew = !!reply && reply !== complaint.reply
  complaint.set({ ...(reply !== undefined && { reply }), ...(status && { status }) })
  await complaint.save()
  await AuditLog.create({ admin: adminId, action: `complaint.${status || 'answered'}`, target: complaint._id })
  let emailed = null
  if (isNew) {
    await tell(complaint.user, `Support replied to "${complaint.subject}".`, complaint.role === 'seller' ? '/seller/support' : '/contact')
    emailed = await sendEmail({
      to: complaint.email, subject: `Re: ${complaint.subject}`,
      text: `Hello ${complaint.from},\n\n${reply}\n\nMY CLOTHING support\n\nYou wrote:\n${complaint.text}`,
    }).then(() => true, (error) => { logEmailError('Support reply', error); return false })
  }
  return { ...toFull(complaint), emailed }
}
