export const COMMISSION_RATE = 10 // percent. The starting value: admins change it in the settings, or for one shop
export const RETURN_DAYS = 7 // how long after delivery a customer can ask for a return
export const PAYOUT_DELAY_DAYS = RETURN_DAYS // earnings unlock when the return window closes
export const TIME_ZONE = 'Asia/Kathmandu' // months in reports follow Nepal time

export const PAYMENT_METHODS = ['cod', 'esewa', 'khalti']
export const ENABLED_METHODS = ['cod'] // what the checkout accepts. Online payment arrives in Phase 10
export const ORDER_FLOW = ['pending', 'accepted', 'processing', 'shipped', 'delivered']
export const STOPPED = ['rejected', 'cancelled']
export const ACTIVE = ['pending', 'accepted', 'processing', 'shipped']
export const CUSTOMER_CANCELLABLE = ['pending', 'accepted'] // until the shop starts preparing it
export const CANCELLABLE = ['pending', 'accepted', 'processing'] // by an admin. After shipping it is a return
// What a seller may do next.
export const SELLER_STEPS = { pending: ['accepted', 'rejected'], accepted: ['processing'], processing: ['shipped'], shipped: ['delivered'] }
