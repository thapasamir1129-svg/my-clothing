import { startLocalDb } from './local-db.js'

// Tests never use the database in .env. They start their own on this computer, or use TEST_MONGODB_URI if it is set.
export default async function setup({ provide }) {
  if (process.env.TEST_MONGODB_URI) return provide('mongoUri', process.env.TEST_MONGODB_URI)
  const db = await startLocalDb()
  provide('mongoUri', db.uri())
  return () => db.stop()
}
