import { tidyPayments } from '../services/payment.service.js'

// Checks unfinished payments now and then every minute. Several servers may do this at once without harm.
export function startPaymentJob(config, every = 60_000) {
  let busy = false
  const run = async () => {
    if (busy) return
    busy = true
    try { await tidyPayments(config) } catch (error) { console.error('Payment check failed:', error.message) } finally { busy = false }
  }
  run()
  const timer = setInterval(run, every)
  timer.unref()
  return () => clearInterval(timer)
}
