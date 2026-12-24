// Creates the demo accounts listed in the README. Accounts that already exist are left alone.
import { connectDb, disconnectDb } from '../src/config/db.js'
import { loadEnv } from '../src/config/env.js'
import { User } from '../src/models/User.js'
import { hashPassword } from '../src/services/auth.service.js'

const ACCOUNTS = [
  ['admin', 'Marketplace Admin', 'admin@myclothing.test', 'admin123'],
  ['customer', 'Sita Sharma', 'customer@myclothing.test', 'customer123'],
  ['customer', 'Ramesh Thapa', 'ramesh@myclothing.test', 'customer123'],
  ['seller', 'Anil Shrestha', 'seller@myclothing.test', 'seller123'],
  ['seller', 'Mina Gurung', 'seller2@myclothing.test', 'seller123'],
  ['seller', 'Bikash Rai', 'pending@myclothing.test', 'seller123'],
]

try {
  const env = loadEnv()
  if (env.NODE_ENV === 'production') throw new Error('These passwords are public. Never create demo accounts on the live site.')
  await connectDb(env.MONGODB_URI, { dnsServers: env.DNS_SERVERS })
  for (const [role, name, email, password] of ACCOUNTS) {
    if (await User.exists({ email })) { console.log(`exists   ${email}`); continue }
    await User.create({ role, name, email, phone: '9800000000', passwordHash: await hashPassword(password) })
    console.log(`created  ${email}`)
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await disconnectDb()
}
