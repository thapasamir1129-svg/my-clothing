// The demo accounts' passwords are printed on the login page, so on the internet these accounts are limited. See middleware/demo.js.
export const DEMO_ACCOUNTS = [
  ['admin', 'Marketplace Admin', 'admin@myclothing.test', 'admin123'],
  ['customer', 'Sita Sharma', 'customer@myclothing.test', 'customer123'],
  ['customer', 'Ramesh Thapa', 'ramesh@myclothing.test', 'customer123'],
  ['seller', 'Anil Shrestha', 'seller@myclothing.test', 'seller123'],
  ['seller', 'Mina Gurung', 'seller2@myclothing.test', 'seller123'],
  ['seller', 'Bikash Rai', 'pending@myclothing.test', 'seller123'],
]
export const DEMO_EMAILS = new Set(DEMO_ACCOUNTS.map(([, , email]) => email))
