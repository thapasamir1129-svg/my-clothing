// Creates the first admin of a new site. The password comes from ADMIN_PASSWORD, so it is never shown or saved in the command.
// Usage: ADMIN_EMAIL=... ADMIN_NAME=... ADMIN_PHONE=... ADMIN_PASSWORD=... npm run create-admin
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import { connectDb, disconnectDb } from '../src/config/db.js'
import { loadEnv } from '../src/config/env.js'
import { User } from '../src/models/User.js'
import { hashPassword } from '../src/services/auth.service.js'

const schema = z.object({
  ADMIN_EMAIL: z.email().transform((s) => s.trim().toLowerCase()),
  ADMIN_NAME: z.string().trim().min(2),
  ADMIN_PHONE: z.string().regex(/^9[678]\d{8}$/, 'must be 10 digits starting with 96, 97 or 98'),
  ADMIN_PASSWORD: z.string().min(12, 'must be at least 12 characters').max(72),
})

export async function createAdmin(source) {
  const result = schema.safeParse(source)
  if (!result.success) throw new Error(result.error.issues.map((i) => `${i.path[0]}: ${source[i.path[0]] ? i.message : 'is missing'}`).join('\n'))
  const { ADMIN_EMAIL: email, ADMIN_NAME: name, ADMIN_PHONE: phone, ADMIN_PASSWORD: password } = result.data
  // An existing account is never changed: that would let this script take it over.
  if (await User.exists({ email })) throw new Error('An account with this email already exists. Nothing was changed.')
  await User.create({ role: 'admin', name, email, phone, passwordHash: await hashPassword(password) })
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const env = loadEnv()
    await connectDb(env.MONGODB_URI, { dnsServers: env.DNS_SERVERS })
    await createAdmin(process.env)
    console.log('The admin account was created.')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  } finally {
    await disconnectDb()
  }
}
