export const COMMISSION_RATE = 10 // percent. The starting value: admins change it in the settings, or for one shop
export const RETURN_DAYS = 7 // how long after delivery a customer can ask for a return
export const PAYOUT_DELAY_DAYS = RETURN_DAYS // earnings unlock when the return window closes
export const TIME_ZONE = 'Asia/Kathmandu' // months in reports follow Nepal time

export const PAYMENT_METHODS = ['cod', 'qr', 'esewa', 'khalti'] // qr: the buyer pays each shop directly
export const QR_MINUTES = 60 // how long the stock is kept while the buyer pays a shop's QR and sends the transaction ID
export const QR_TRIES = 5 // transaction IDs a buyer may send for one shop's part
export const QR_OPEN = ['waiting', 'rejected'] // the buyer still has to send a (new) transaction ID
export const PAY_MINUTES = 30 // how long the stock is kept for an online order that is not paid yet
export const MIN_ONLINE = 1000 // paisa. Khalti accepts Rs. 10 or more
export const ORDER_FLOW = ['pending', 'accepted', 'processing', 'shipped', 'delivered']
export const STOPPED = ['rejected', 'cancelled']
export const ACTIVE = ['pending', 'accepted', 'processing', 'shipped']
export const CUSTOMER_CANCELLABLE = ['pending', 'accepted'] // until the shop starts preparing it
export const CANCELLABLE = ['pending', 'accepted', 'processing'] // by an admin. After shipping it is a return
// What a seller may do next.
export const SELLER_STEPS = { pending: ['accepted', 'rejected'], accepted: ['processing'], processing: ['shipped'], shipped: ['delivered'] }
