import { beforeEach } from 'vitest'
import { Payment } from '../src/models/Payment.js'
import { Order } from '../src/models/Order.js'
import { API, useCheckoutApp } from './checkout-helpers.js'

export const HOUR = 60 * 60 * 1000

// Adds pretend providers. Set ctx.answer to what they say when asked; a function can also throw.
export function usePaymentApp() {
  const ctx = useCheckoutApp()
  beforeEach(async () => {
    await Payment.init()
    await Payment.deleteMany()
    ctx.answer = { result: 'open' }
    ctx.started = []
    const provider = (name) => ({
      start: async (details) => { ctx.started.push({ name, ...details }); return { providerId: `${name}-${details.key}`, url: `https://${name}.test/pay` } },
      check: async (payment) => ({ received: payment.amount, transactionId: `T-${payment.key}`, ...(typeof ctx.answer === 'function' ? ctx.answer(payment) : ctx.answer) }),
    })
    ctx.config = ctx.app.get('config')
    ctx.config.providers = { esewa: provider('esewa'), khalti: provider('khalti') }
  })
  // Orders one of each product online and starts paying. Resolves to { number, key }.
  ctx.payFor = async (agent, products, changes) => {
    const { body } = await ctx.place(agent, products.map((p) => [p, 1]), { method: 'esewa', ...changes }).expect(201)
    const { number } = body.data
    await agent.post(`${API}/payments/start`).send({ number }).expect(201)
    return { number, key: ctx.started.at(-1).key }
  }
  ctx.runOut = (number) => Order.updateOne({ number }, { 'payment.expiresAt': new Date(Date.now() - 1000) })
  return ctx
}
