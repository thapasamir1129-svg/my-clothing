// The real server on the temporary database. With ONLINE_PAYMENTS=1 every payment method is on,
// and eSewa and Khalti point at the stand-in payment site.
import { createApp } from '../server/src/app.js'
import { connectDb } from '../server/src/config/db.js'
import { startPaymentJob } from '../server/src/jobs/payments.js'
import { createMailer } from '../server/src/services/email.service.js'
import { createEsewa, createKhalti } from '../server/src/services/payment-providers.js'
import { PAY_URL, SECRET, startFakePay } from './fakepay.js'

const { MONGODB_URI, JWT_SECRET, PORT, SITE, ONLINE_PAYMENTS, DEMO_LIMITS } = process.env
if (!/^mongodb:\/\/127\.0\.0\.1[:/]/.test(MONGODB_URI)) throw new Error('The browser checks only run on a database on this computer.')
await connectDb(MONGODB_URI)

const providers = ONLINE_PAYMENTS ? {
  esewa: createEsewa({ productCode: 'EPAYTEST', secret: SECRET, urls: { form: `${PAY_URL}/esewa/form`, status: `${PAY_URL}/esewa/status` } }),
  khalti: createKhalti({ secretKey: SECRET, url: `${PAY_URL}/khalti` }),
} : {}
if (ONLINE_PAYMENTS) startFakePay()
const config = {
  jwtSecret: JWT_SECRET, secureCookies: false, demoLimits: !!DEMO_LIMITS, clientUrl: SITE, providers, qrEnabled: !!ONLINE_PAYMENTS,
  cloudinary: { cloudName: 'demo', apiKey: 'key', apiSecret: 'secret' }, // uploads are answered by the flow itself
  sendEmail: createMailer({ smtpUrl: '', from: 'test@myclothing.test' }), // printed, so a flow can read reset links
}
startPaymentJob(config, 3000)
createApp({ requestsPerMinute: 5000, clientOrigins: [SITE], config }).listen(PORT)
