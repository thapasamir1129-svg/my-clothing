export const COMMISSION_RATE = 10 // percent. The starting value: admins change it in the settings, or for one shop
export const PAYOUT_DELAY_DAYS = 7 // the return window: earnings unlock this long after delivery
export const TIME_ZONE = 'Asia/Kathmandu' // months in reports follow Nepal time

export const PAYMENT_METHODS = ['cod', 'esewa', 'khalti']
export const ORDER_FLOW = ['pending', 'accepted', 'processing', 'shipped', 'delivered']
export const STOPPED = ['rejected', 'cancelled']
export const ACTIVE = ['pending', 'accepted', 'processing', 'shipped']
export const CANCELLABLE = ['pending', 'accepted', 'processing'] // by an admin. After shipping it is a return
// What a seller may do next.
export const SELLER_STEPS = { pending: ['accepted', 'rejected'], accepted: ['processing'], processing: ['shipped'], shipped: ['delivered'] }
