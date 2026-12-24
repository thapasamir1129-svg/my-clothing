import dns from 'node:dns'
import mongoose from 'mongoose'

mongoose.set('sanitizeFilter', true) // stops { "$ne": "" } style values from being run as query operators
mongoose.set('strictQuery', true)

export function connectDb(uri, { dnsServers = [], ...options } = {}) {
  if (dnsServers.length) dns.setServers(dnsServers)
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, ...options })
}

export const disconnectDb = () => mongoose.disconnect()

export async function isDbReady() {
  if (mongoose.connection.readyState !== 1) return false
  try {
    await mongoose.connection.db.admin().ping()
    return true
  } catch {
    return false
  }
}
