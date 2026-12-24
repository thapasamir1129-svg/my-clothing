export const COLORS = {
  Black: '#1d1d1f', White: '#f8f8f6', Grey: '#9a9a98', Beige: '#cdb894', Navy: '#27345c',
  Red: '#a32c38', Green: '#4c6b52', Brown: '#7a5538', Blue: '#6f96bd', Pink: '#d9929f',
}
const CLOTHES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
const KIDS = ['2-3Y', '4-5Y', '6-7Y', '8-9Y']
const SHOES = ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45']
export const SIZES = [...CLOTHES, ...KIDS, ...SHOES, 'Free']
export const sizesFor = (category) => (category === 'Shoes' ? SHOES : category === "Kids' Clothing" ? KIDS : ['Bags', 'Accessories'].includes(category) ? ['Free', ...CLOTHES] : [...CLOTHES, 'Free'])
export const ORDER_FLOW = ['Pending', 'Accepted', 'Processing', 'Shipped', 'Delivered']
export const PAYMENT_METHODS = ['Cash on Delivery', 'eSewa', 'Khalti', 'Mobile Banking', 'QR Payment']

// The server's sample records have these fixed IDs (server/scripts/seed.js).
const fixedId = (start, n) => start + String(n).padStart(24 - start.length, '0')
const shopId = (n) => fixedId('5e11e2', n)
const productId = (n) => fixedId('ca7a10', n)

const person = (id, role, name, email, extra = {}) => ({
  id, role, name, email, phone: '9800000000', addresses: [], wishlist: [], active: true, ...extra,
})

export function makeSeed() {
  const users = [
    person('u-admin', 'admin', 'Marketplace Admin', 'admin@myclothing.test'),
    person('u-cust', 'customer', 'Sita Sharma', 'customer@myclothing.test', {
      addresses: [{ id: 'a-1', name: 'Sita Sharma', phone: '9800000000', line: 'Baneshwor, Ward 10', city: 'Kathmandu', district: 'Kathmandu' }],
    }),
    person('u-cust2', 'customer', 'Ramesh Thapa', 'ramesh@myclothing.test'),
    person('u-s1', 'seller', 'Anil Shrestha', 'seller@myclothing.test'),
    person('u-s2', 'seller', 'Mina Gurung', 'seller2@myclothing.test'),
    person('u-s3', 'seller', 'Bikash Rai', 'pending@myclothing.test'),
  ]
  // number, name, price, size, colour, shop
  const items = {
    1: ['Heavy cotton crew tee', 850, 'S', 'Black', 1], 5: ['Fleece pullover hoodie', 2900, 'S', 'Grey', 1], 6: ['Flared day dress', 2450, 'XS', 'Red', 2],
    8: ['Handloom cotton saree', 4600, 'Free', 'Red', 1], 12: ['Cosy kids hoodie', 1600, '2-3Y', 'Red', 2], 17: ['Everyday backpack', 1990, 'Free', 'Black', 1],
  }
  const order = (n, customerId, item, qty, status, date, method) => {
    const [name, price, size, color, shop] = items[item]
    const who = users.find((u) => u.id === customerId)
    return {
      id: `MC-${n}`, customerId, sellerId: shopId(shop), status, date,
      items: [{ productId: productId(item), name, size, color, qty, price }],
      subtotal: price * qty, discount: 0, delivery: 100, total: price * qty + 100,
      payment: { method, status: method === 'Cash on Delivery' ? (status === 'Delivered' ? 'Paid' : 'Pay on delivery') : 'Paid', ref: '' },
      address: { name: who.name, phone: who.phone, line: 'Baneshwor', city: 'Kathmandu', district: 'Kathmandu' },
      history: [{ status, date }],
    }
  }
  const orders = [
    order(1001, 'u-cust', 1, 2, 'Delivered', '2026-10-12', 'Cash on Delivery'),
    order(1002, 'u-cust2', 8, 1, 'Delivered', '2026-11-05', 'eSewa'),
    order(1003, 'u-cust', 6, 1, 'Shipped', '2026-12-08', 'Khalti'),
    order(1004, 'u-cust2', 17, 1, 'Pending', '2026-12-13', 'Cash on Delivery'),
    order(1005, 'u-cust2', 5, 1, 'Delivered', '2026-12-01', 'Cash on Delivery'),
    order(1006, 'u-cust', 12, 2, 'Processing', '2026-12-11', 'Cash on Delivery'),
  ]

  return {
    version: 3, session: null, users, sellers: [], products: [], categories: [], orders,
    cart: [], recent: [], compare: [], payouts: [], subscribers: [], guestOrders: [], waitlist: [],
    reviews: [
      { id: 'r-1', productId: productId(1), userId: 'u-cust', name: 'Sita', rating: 5, text: 'Thick fabric and true to size.', date: '2026-10-20', reply: '', hidden: false },
      { id: 'r-2', productId: productId(8), userId: 'u-cust2', name: 'Ramesh', rating: 4, text: 'Lovely weave. Delivery took three days.', date: '2026-11-12', reply: '', hidden: false },
      { id: 'r-3', productId: productId(5), userId: 'u-cust2', name: 'Ramesh', rating: 4, text: 'Warm and soft.', date: '2026-12-04', reply: '', hidden: false },
    ],
    questions: [{ id: 'q-1', productId: productId(1), name: 'Ramesh', text: 'Does it shrink after washing?', answer: 'Very little if washed cold.', date: '2026-11-01' }],
    coupons: [
      { id: 'c-1', code: 'WELCOME10', type: 'percent', value: 10, min: 1000, sellerId: '', active: true },
      { id: 'c-2', code: 'CLOSET200', type: 'flat', value: 200, min: 2000, sellerId: shopId(1), active: true },
    ],
    banners: [{ id: 'b-1', title: 'The winter edit', text: 'Layers, knits and jackets from independent sellers across Nepal.', link: '/category/Seasonal%20Collection', active: true }],
    complaints: [{ id: 't-1', from: 'Ramesh Thapa', email: 'ramesh@myclothing.test', userId: 'u-cust2', subject: 'Late delivery', text: 'My order took longer than shown.', status: 'Open', reply: '', date: '2026-11-13' }],
    refunds: [],
    notifications: [{ id: 'n-1', to: shopId(1), text: 'Welcome to MY CLOTHING.', date: '2026-11-02', read: false }],
    settings: { announcement: 'Free delivery on orders above Rs. 5,000', feeValley: 100, feeOutside: 200, freeFrom: 5000, commission: 10, supportEmail: 'help@myclothing.test' },
  }
}

// Brings data saved by an older version of the site up to date without losing orders or accounts.
// Products and shops used to have IDs like p-1 and s-1. They now live on the server, so the browser's copies are dropped.
export function migrate(saved) {
  if (saved?.version === 3) return saved
  if (![1, 2].includes(saved?.version)) return makeSeed()
  const text = JSON.stringify({ ...saved, products: [], sellers: [], categories: [] })
    .replace(/"p-(\d+)"/g, (_, n) => `"${productId(n)}"`).replace(/"s-(\d+)"/g, (_, n) => `"${shopId(n)}"`)
  return { guestOrders: [], waitlist: [], ...JSON.parse(text), version: 3 }
}
