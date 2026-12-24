import { createApp } from './app.js'
import { connectDb, disconnectDb } from './config/db.js'
import { loadEnv } from './config/env.js'

async function start() {
  const env = loadEnv()
  await connectDb(env.MONGODB_URI, { dnsServers: env.DNS_SERVERS, autoIndex: env.NODE_ENV !== 'production' })
  console.log('Database connected.')

  const app = createApp({ clientOrigins: env.CLIENT_ORIGINS, trustProxy: env.TRUST_PROXY, log: env.NODE_ENV === 'development' })
  const server = app.listen(env.PORT, (error) => {
    if (error) { console.error(`Could not start on port ${env.PORT}: ${error.message}`); process.exit(1) }
    console.log(`API running at http://localhost:${env.PORT}/api/v1/health`)
  })

  // Finish open requests before stopping, for example when Render deploys a new version.
  const stop = () => {
    setTimeout(() => process.exit(1), 10_000).unref()
    server.close(async () => { await disconnectDb(); process.exit(0) })
  }
  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
}

start().catch((error) => {
  console.error(`Server did not start.\n${error.message}`)
  process.exit(1)
})
