import { PAY_URL } from '../fakepay.js'
import { SITE, bagTee, btn, fill, guest } from '../helpers.js'

export default () => ({
  'pay: provider down keeps the order': async (p) => {
    await fetch(`${PAY_URL}/down?on=1`)
    await bagTee(p)
    await p.goto(`${SITE}/checkout`)
    await fill(p, guest('Guest Down'))
    await p.getByRole('radio', { name: 'eSewa' }).check()
    await btn(p, 'Pay with eSewa').click()
    // The browser itself opens eSewa's form, so only Khalti can fail before leaving the shop.
    await p.waitForURL(/4400/)
    await p.goBack()
    await p.getByText('Your order is saved. Pay to confirm it.').waitFor()
    await p.getByRole('button', { name: 'Pay with Khalti' }).click()
    await p.locator('.toasts p').getByText('is not answering right now').waitFor()
    await fetch(`${PAY_URL}/down?on=0`)
    await p.getByRole('button', { name: 'Pay with Khalti' }).click()
    await p.getByRole('link', { name: 'Pay now' }).click()
    await p.getByText('Payment received. Thank you.').waitFor()
  },
})
