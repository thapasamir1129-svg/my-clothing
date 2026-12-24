export const COMMISSION_RATE = 10 // percent, unless a shop has its own rate
export const PAYOUT_DELAY_DAYS = 7 // the return window: earnings unlock this long after delivery
export const TIME_ZONE = 'Asia/Kathmandu' // months in reports follow Nepal time

export const PAYMENT_METHODS = ['cod', 'esewa', 'khalti']
export const ORDER_FLOW = ['pending', 'accepted', 'processing', 'shipped', 'delivered']
export const STOPPED = ['rejected', 'cancelled']
export const ACTIVE = ['pending', 'accepted', 'processing', 'shipped']
// What a seller may do next. Customers and admins get their own rules in later phases.
export const SELLER_STEPS = { pending: ['accepted', 'rejected'], accepted: ['processing'], processing: ['shipped'], shipped: ['delivered'] }
