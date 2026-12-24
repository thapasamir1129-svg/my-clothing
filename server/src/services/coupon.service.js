import { Coupon } from '../models/Coupon.js'
import { ApiError } from '../utils/ApiError.js'

const toView = (c) => ({ id: c.id, code: c.code, shop: c.seller?.shopName || null, type: c.type, value: c.value, min: c.min, maxUses: c.maxUses, used: c.used, endsAt: c.endsAt, active: c.active })
const missing = () => new ApiError(404, 'NOT_FOUND', 'That coupon was not found.')

// scope limits what the caller may touch: { seller: shop._id } for sellers, {} for admins.
export const listCoupons = async (scope) => (await Coupon.find(scope).sort({ _id: -1 }).limit(200).populate('seller', 'shopName')).map(toView)

export async function addCoupon(seller, details) {
  if (await Coupon.exists({ code: details.code })) throw new ApiError(409, 'DUPLICATE', 'That coupon code already exists.', { code: 'That coupon code already exists.' })
  return toView(await Coupon.create({ ...details, seller }))
}
export async function switchCoupon(scope, id, active) {
  const coupon = await Coupon.findOneAndUpdate({ ...scope, _id: id }, { active }, { returnDocument: 'after' }).populate('seller', 'shopName')
  if (!coupon) throw missing()
  return toView(coupon)
}
export async function removeCoupon(scope, id) {
  if (!(await Coupon.findOneAndDelete({ ...scope, _id: id }))) throw missing()
}
