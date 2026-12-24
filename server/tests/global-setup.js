import { existsSync } from 'node:fs'

// Tests use the database server in .env. Each file makes its own "test-..." database there and removes it
// afterwards, so your real data is never touched.
export default function setup({ provide }) {
  if (existsSync('.env')) process.loadEnvFile('.env')
  provide('mongoUri', process.env.MONGODB_URI || '')
  provide('dnsServers', (process.env.DNS_SERVERS || '').split(',').filter(Boolean))
}
