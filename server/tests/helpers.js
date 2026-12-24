import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, inject } from 'vitest'
import mongoose from 'mongoose'
import { connectDb, disconnectDb } from '../src/config/db.js'

export const ORIGIN = 'http://localhost:5173'

// Gives each test file its own empty database, so files can run at the same time.
export function useTestDb() {
  const dbName = `test-${randomUUID().slice(0, 18)}`
  beforeAll(() => {
    const uri = inject('mongoUri')
    if (!uri) throw new Error('These tests need a database. Fill in MONGODB_URI in server/.env.')
    return connectDb(uri, { dbName, dnsServers: inject('dnsServers') })
  })
  afterAll(async () => {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase() // never anything but the test database
    await disconnectDb()
  })
}
