import { createApp } from './app.js'
import { connectDb, disconnectDb } from './config/db.js'
import { loadEnv } from './config/env.js'
import { startPaymentJob } from './jobs/payments.js'
import { createMailer, emailsFinished } from './services/email.service.js'
import { createProviders } from './services/payment-providers.js'

async function start() {
  const env = loadEnv()
  await connectDb(env.MONGODB_URI, { dnsServers: env.DNS_SERVERS })
  console.log('Database connected.')

  const config = {
    jwtSecret: env.JWT_SECRET,
    secureCookies: env.NODE_ENV === 'production',
    demoLimits: env.NODE_ENV === 'production', // see middleware/demo.js
    cloudinary: env.CLOUDINARY_URL,
    clientUrl: env.CLIENT_ORIGINS[0],
    sendEmail: createMailer({ smtpUrl: env.SMTP_URL, from: env.EMAIL_FROM }),
    providers: createProviders(env),
    qrEnabled: env.QR_ENABLED,
  }
  const app = createApp({
    requestsPerMinute: env.REQUESTS_PER_MINUTE,
    clientOrigins: env.CLIENT_ORIGINS,
    trustProxy: env.TRUST_PROXY,
    log: env.NODE_ENV === 'development',
    config,
  })
  const stopJob = startPaymentJob(config)
  const server = app.listen(env.PORT, (error) => {
    if (error) { console.error(`Could not start on port ${env.PORT}: ${error.message}`); process.exit(1) }
    console.log(`API running at http://localhost:${env.PORT}/api/v1/health`)
  })

  // Finish open requests before stopping, for example when Render deploys a new version.
  const stop = () => {
    stopJob()
    setTimeout(() => process.exit(1), 10_000).unref()
    server.close(async () => { await emailsFinished(); await disconnectDb(); process.exit(0) })
  }
  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
}

start().catch((error) => {
  console.error(`Server did not start.\n${error.message}`)
  process.exit(1)
})
