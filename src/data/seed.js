import { hash } from '../lib/utils.js'
import { COPY, FABRIC_BY_NAME, TYPE_DETAILS } from './details.js'

export const COLORS = {
  Black: '#1d1d1f', White: '#f8f8f6', Grey: '#9a9a98', Beige: '#cdb894', Navy: '#27345c',
  Red: '#a32c38', Green: '#4c6b52', Brown: '#7a5538', Blue: '#6f96bd', Pink: '#d9929f',
}
const CLOTHES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
const KIDS = ['2-3Y', '4-5Y', '6-7Y', '8-9Y']
const SHOES = ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45']
export const SIZES = [...CLOTHES, ...KIDS, ...SHOES, 'Free']
export const sizesFor = (category) => (category === 'Shoes' ? SHOES : category === "Kids' Clothing" ? KIDS : ['Bags', 'Accessories'].includes(category) ? ['Free', ...CLOTHES] : [...CLOTHES, 'Free'])
export const BRANDS = ['Himal Thread', 'Urban Aama', 'Newa Loom', 'Trailside', 'Little Lali', 'Koshi & Co']
export const ORDER_FLOW = ['Pending', 'Accepted', 'Processing', 'Shipped', 'Delivered']
export const PAYMENT_METHODS = ['Cash on Delivery', 'eSewa', 'Khalti', 'Mobile Banking', 'QR Payment']

const categories = [
  ["Men's Clothing", ['T-shirts', 'Shirts', 'Jeans', 'Jackets', 'Hoodies']],
  ["Women's Clothing", ['Dresses', 'Skirts', 'Sarees', 'T-shirts', 'Jackets']],
  ["Kids' Clothing", ['T-shirts', 'Hoodies', 'Dresses', 'Jeans']],
  ['Shoes', ['Sneakers', 'Boots']],
  ['Bags', ['Backpacks', 'Handbags']],
  ['Accessories', ['Caps', 'Scarves']],
  ['Sportswear', ['T-shirts', 'Joggers', 'Hoodies']],
  ['Seasonal Collection', ['Jackets', 'Hoodies', 'Sarees']],
].map(([name, subs], i) => ({ id: `cat-${i}`, name, subs }))

// name, category index, sub, gender, price, discount price, brand, seller, colours, sizes, stock
const rows = [
  ['Heavy cotton crew tee', 0, 'T-shirts', 'Men', 1100, 850, 0, 1, 'Black,White,Beige', 'S,M,L,XL', 40],
  ['Oxford button-down shirt', 0, 'Shirts', 'Men', 2200, 0, 5, 1, 'White,Blue,Navy', 'M,L,XL', 25],
  ['Straight fit jeans', 0, 'Jeans', 'Men', 3200, 2650, 1, 2, 'Navy,Black', 'S,M,L,XL', 18],
  ['Quilted bomber jacket', 0, 'Jackets', 'Men', 4800, 3900, 3, 2, 'Black,Green', 'M,L,XL', 9],
  ['Fleece pullover hoodie', 0, 'Hoodies', 'Men', 2900, 0, 0, 1, 'Grey,Black,Brown', 'S,M,L,XL', 30],
  ['Flared day dress', 1, 'Dresses', 'Women', 3100, 2450, 1, 2, 'Red,Black,Green', 'XS,S,M,L', 22],
  ['Pleated midi skirt', 1, 'Skirts', 'Women', 2100, 0, 1, 2, 'Beige,Black', 'S,M,L', 16],
  ['Handloom cotton saree', 1, 'Sarees', 'Women', 5500, 4600, 2, 1, 'Red,Green,Navy', 'Free', 12],
  ['Ribbed fitted tee', 1, 'T-shirts', 'Women', 950, 0, 0, 1, 'White,Pink,Black', 'XS,S,M,L', 45],
  ['Cropped denim jacket', 1, 'Jackets', 'Women', 3900, 3200, 3, 2, 'Blue,Black', 'S,M,L', 4],
  ['Printed play tee', 2, 'T-shirts', 'Kids', 650, 500, 4, 2, 'Pink,Blue,White', '2-3Y,4-5Y,6-7Y,8-9Y', 50],
  ['Cosy kids hoodie', 2, 'Hoodies', 'Kids', 1600, 0, 4, 2, 'Red,Navy,Grey', '2-3Y,4-5Y,6-7Y,8-9Y', 20],
  ['Twirl party dress', 2, 'Dresses', 'Kids', 1900, 1500, 4, 2, 'Pink,Red', '2-3Y,4-5Y,6-7Y,8-9Y', 3],
  ['Stretch kids jeans', 2, 'Jeans', 'Kids', 1400, 0, 4, 2, 'Blue,Navy', '2-3Y,4-5Y,6-7Y,8-9Y', 0],
  ['Canvas low sneakers', 3, 'Sneakers', 'Unisex', 2800, 2300, 3, 1, 'White,Black', '37,38,39,40,41,42,43', 26],
  ['Suede ankle boots', 3, 'Boots', 'Unisex', 5200, 0, 5, 1, 'Brown,Black', '38,39,40,41,42,43', 8],
  ['Everyday backpack', 4, 'Backpacks', 'Unisex', 2600, 1990, 3, 1, 'Black,Green,Beige', 'Free', 35],
  ['Structured handbag', 4, 'Handbags', 'Women', 3400, 0, 2, 2, 'Brown,Black,Beige', 'Free', 11],
  ['Washed cotton cap', 5, 'Caps', 'Unisex', 700, 0, 5, 1, 'Beige,Black,Navy', 'Free', 60],
  ['Woven winter scarf', 5, 'Scarves', 'Unisex', 1200, 900, 2, 1, 'Red,Grey,Beige', 'Free', 28],
  ['Quick-dry training tee', 6, 'T-shirts', 'Men', 1300, 990, 3, 1, 'Black,Blue', 'S,M,L,XL', 33],
  ['Tapered joggers', 6, 'Joggers', 'Unisex', 2000, 0, 3, 2, 'Black,Grey,Navy', 'S,M,L,XL', 27],
  ['Puffer winter jacket', 7, 'Jackets', 'Unisex', 6500, 4900, 3, 1, 'Black,Red,Beige', 'M,L,XL', 14],
  ['Festive silk-blend saree', 7, 'Sarees', 'Women', 7200, 5900, 2, 2, 'Red,Pink', 'Free', 6],
]

const person = (id, role, name, email, pass, extra = {}) => ({
  id, role, name, email, phone: '9800000000', pass: hash(pass), addresses: [], wishlist: [], active: true, ...extra,
})

export function makeSeed() {
  const users = [
    person('u-admin', 'admin', 'Marketplace Admin', 'admin@myclothing.test', 'admin123'),
    person('u-cust', 'customer', 'Sita Sharma', 'customer@myclothing.test', 'customer123', {
      addresses: [{ id: 'a-1', name: 'Sita Sharma', phone: '9800000000', line: 'Baneshwor, Ward 10', city: 'Kathmandu', district: 'Kathmandu' }],
    }),
    person('u-cust2', 'customer', 'Ramesh Thapa', 'ramesh@myclothing.test', 'customer123'),
    person('u-s1', 'seller', 'Anil Shrestha', 'seller@myclothing.test', 'seller123'),
    person('u-s2', 'seller', 'Mina Gurung', 'seller2@myclothing.test', 'seller123'),
    person('u-s3', 'seller', 'Bikash Rai', 'pending@myclothing.test', 'seller123'),
  ]
  const shop = (n, shopName, address, status) => ({
    id: `s-${n}`, userId: `u-s${n}`, shopName, address, type: 'Retail shop', pan: `10000000${n}`, panFile: 'pan.pdf', logo: '',
    description: `${shopName} sells everyday clothing from Nepal.`, status, note: '', date: '2026-11-02',
    bank: { bankName: 'Sample Bank', holder: shopName, accountLast4: '4321', esewa: '9800000000', khalti: '', mobile: '', qr: '' },
  })
  const sellers = [shop(1, 'Kathmandu Closet', 'New Road, Kathmandu', 'Approved'), shop(2, 'Pokhara Style House', 'Lakeside, Pokhara', 'Approved'), shop(3, 'Dharan Denim', 'Bhanu Chowk, Dharan', 'Pending')]

  const products = rows.map(([name, c, sub, gender, price, discountPrice, b, s, colors, sizes, stock], i) => ({
    id: `p-${i + 1}`, sellerId: `s-${s}`, name, category: categories[c].name, sub, gender, price, discountPrice, brand: BRANDS[b],
    colors: colors.split(','), sizes: sizes.split(','), stock, sku: `MC-${1000 + i}`, images: [],
    fabric: (FABRIC_BY_NAME[name] || TYPE_DETAILS[sub])[0], care: (FABRIC_BY_NAME[name] || TYPE_DETAILS[sub])[1], fit: (FABRIC_BY_NAME[name] || TYPE_DETAILS[sub])[2],
    description: COPY[name],
    returns: '7-day return for unused items with tags.', shipping: 'Ships within 2 working days.',
    added: `2026-${String(9 + (i % 4)).padStart(2, '0')}-${String(1 + (i % 12)).padStart(2, '0')}`,
    sold: (i * 37) % 120, views: (i * 53) % 400, flash: i % 7 === 3, active: true,
  }))

  const order = (n, customerId, pid, qty, status, date, method) => {
    const p = products.find((x) => x.id === pid)
    const price = p.discountPrice || p.price
    const who = users.find((u) => u.id === customerId)
    return {
      id: `MC-${n}`, customerId, sellerId: p.sellerId, status, date,
      items: [{ productId: p.id, name: p.name, size: p.sizes[0], color: p.colors[0], qty, price }],
      subtotal: price * qty, discount: 0, delivery: 100, total: price * qty + 100,
      payment: { method, status: method === 'Cash on Delivery' ? (status === 'Delivered' ? 'Paid' : 'Pay on delivery') : 'Paid', ref: '' },
      address: { name: who.name, phone: who.phone, line: 'Baneshwor', city: 'Kathmandu', district: 'Kathmandu' },
      history: [{ status, date }],
    }
  }
  const orders = [
    order(1001, 'u-cust', 'p-1', 2, 'Delivered', '2026-10-12', 'Cash on Delivery'),
    order(1002, 'u-cust2', 'p-8', 1, 'Delivered', '2026-11-05', 'eSewa'),
    order(1003, 'u-cust', 'p-6', 1, 'Shipped', '2026-12-08', 'Khalti'),
    order(1004, 'u-cust2', 'p-17', 1, 'Pending', '2026-12-13', 'Cash on Delivery'),
    order(1005, 'u-cust2', 'p-5', 1, 'Delivered', '2026-12-01', 'Cash on Delivery'),
    order(1006, 'u-cust', 'p-12', 2, 'Processing', '2026-12-11', 'Cash on Delivery'),
  ]

  return {
    version: 2, session: null, users, sellers, products, categories, orders,
    cart: [], recent: [], compare: [], payouts: [], subscribers: [], guestOrders: [], waitlist: [],
    reviews: [
      { id: 'r-1', productId: 'p-1', userId: 'u-cust', name: 'Sita', rating: 5, text: 'Thick fabric and true to size.', date: '2026-10-20', reply: '', hidden: false },
      { id: 'r-2', productId: 'p-8', userId: 'u-cust2', name: 'Ramesh', rating: 4, text: 'Lovely weave. Delivery took three days.', date: '2026-11-12', reply: '', hidden: false },
      { id: 'r-3', productId: 'p-5', userId: 'u-cust2', name: 'Ramesh', rating: 4, text: 'Warm and soft.', date: '2026-12-04', reply: '', hidden: false },
    ],
    questions: [{ id: 'q-1', productId: 'p-1', name: 'Ramesh', text: 'Does it shrink after washing?', answer: 'Very little if washed cold.', date: '2026-11-01' }],
    coupons: [
      { id: 'c-1', code: 'WELCOME10', type: 'percent', value: 10, min: 1000, sellerId: '', active: true },
      { id: 'c-2', code: 'CLOSET200', type: 'flat', value: 200, min: 2000, sellerId: 's-1', active: true },
    ],
    banners: [{ id: 'b-1', title: 'The winter edit', text: 'Layers, knits and jackets from independent sellers across Nepal.', link: '/category/Seasonal%20Collection', active: true }],
    complaints: [{ id: 't-1', from: 'Ramesh Thapa', email: 'ramesh@myclothing.test', userId: 'u-cust2', subject: 'Late delivery', text: 'My order took longer than shown.', status: 'Open', reply: '', date: '2026-11-13' }],
    refunds: [],
    notifications: [{ id: 'n-1', to: 's-1', text: 'Welcome to MY CLOTHING.', date: '2026-11-02', read: false }],
    settings: { announcement: 'Free delivery on orders above Rs. 5,000', feeValley: 100, feeOutside: 200, freeFrom: 5000, commission: 10, supportEmail: 'help@myclothing.test' },
  }
}

// Brings data saved by an older version of the site up to date without losing orders, accounts or seller edits.
export function migrate(saved) {
  if (saved?.version === 2) return saved
  if (saved?.version !== 1) return makeSeed()
  const fresh = new Map(makeSeed().products.map((p) => [p.id, p]))
  for (const p of saved.products) {
    const f = fresh.get(p.id)
    if (!f || !p.description.endsWith('easy to pair with the rest of your wardrobe.')) continue
    Object.assign(p, { description: f.description, care: f.care, fit: f.fit })
    if (['Cotton blend', 'Cotton denim', 'Canvas and suede'].includes(p.fabric)) p.fabric = f.fabric
    if (['Shoes', "Kids' Clothing"].includes(p.category)) p.sizes = f.sizes // these used adult S, M, L before
  }
  // A size that no longer exists cannot be ordered.
  saved.cart = saved.cart.filter((l) => saved.products.find((p) => p.id === l.productId)?.sizes.includes(l.size))
  return { ...saved, version: 2, guestOrders: [], waitlist: [] }
}
