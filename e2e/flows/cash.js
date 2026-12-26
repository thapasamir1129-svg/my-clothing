import { SITE, btn, demo, fill, fits, guest, must, press, toBag } from '../helpers.js'

const SCARF = '20' // no other flow buys it, so its stock can be counted
const stock = async () => (await (await fetch(`${SITE}/api/v1/products?limit=100`)).json()).data.find((p) => p.id.endsWith(SCARF)).stock

// From the bag to the placed order. Returns the order number.
async function order(p, details) {
  await toBag(p, SCARF)
  await p.goto(`${SITE}/cart`)
  await press(p, 'Proceed to checkout')
  await p.waitForURL('**/checkout')
  await p.getByRole('radio', { name: 'Cash on Delivery' }).waitFor()
  must((await p.locator('input[name=method]').count()) === 1, 'Cash on Delivery is the only method')
  must(!/esewa|khalti|\bQR\b/i.test(await p.locator('body').innerText()), 'no trace of the postponed methods')
  await fits(p, 'checkout')
  if (details) await fill(p, details)
  await btn(p, 'Place order').click()
  await p.getByText('Your order is placed').waitFor()
  await p.locator('article').getByText('Pay on delivery').first().waitFor()
  return (await p.locator('article h2').innerText()).trim()
}

export default ({ browser }) => ({
  'cash on delivery: bag, checkout, seller, delivered and paid': async (p) => {
    const before = await stock()
    await demo(p, 'Customer')
    const mine = await order(p)
    const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage()
    const theirs = await order(phone, guest('Guest Buyer'))
    must((await stock()) === before - 2, 'the stock went down by 2')

    const seller = await (await browser.newContext()).newPage()
    seller.setDefaultTimeout(20_000)
    await demo(seller, 'Seller')
    must((await seller.getByRole('link', { name: 'Payment QR' }).count()) === 0, 'the QR page is hidden')
    await seller.goto(`${SITE}/seller/orders`)
    for (const number of [mine, theirs]) await seller.getByRole('row').filter({ hasText: number }).waitFor()
    await seller.goto(`${SITE}/seller/orders/${mine}`)
    await seller.getByText('Cash on Delivery').first().waitFor()
    for (const [button, status] of [['Accept', 'accepted'], ['Mark processing', 'processing'], ['Mark shipped', 'shipped'], ['Mark delivered', 'delivered']]) {
      await press(seller, button)
      await seller.getByText(`Order ${mine}: ${status}.`).waitFor()
    }
    await seller.locator('main').getByText('Paid', { exact: true }).first().waitFor()
    await p.goto(`${SITE}/account/orders`)
    await p.getByRole('article', { name: `Order ${mine}` }).getByText('Delivered').first().waitFor()
    await Promise.all([phone, seller].map((page) => page.context().close()))
  },
})
