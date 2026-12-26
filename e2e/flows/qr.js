import { PICTURE, SITE, btn, demo, fill, fits, guest, loaded, must, press, toBag } from '../helpers.js'

const QR = "Pay to seller's QR"
const attach = async (p) => { await p.setInputFiles('input[type=file]', PICTURE); await p.getByAltText('The picture you chose').waitFor() }
const confirm = (p, name = 'Confirm') => p.locator('dialog[open]').getByRole('button', { name }).click()

export default ({ browser }) => ({
  "qr: a shop's own QR from setup to confirmed payment": async (p) => {
    const open = async () => { const page = await (await browser.newContext()).newPage(); page.setDefaultTimeout(20_000); return page }
    const [seller, visitor, admin] = [await open(), await open(), await open()]
    await demo(seller, 'Seller')
    await seller.goto(`${SITE}/seller/qr`)
    await seller.getByText('You have no payment QR yet').waitFor()
    await seller.fill('#accountName', 'Anil Shrestha')
    await attach(seller)
    await press(seller, 'Save')
    must(await loaded(seller.getByAltText('Your payment QR')), 'the saved QR is shown')

    // Two shops: one has a QR, the other is paid in cash.
    await p.setViewportSize({ width: 390, height: 844 })
    await demo(p, 'Customer')
    for (const id of ['17', '12']) await toBag(p, id)
    await p.goto(`${SITE}/checkout`)
    await p.getByRole('radio', { name: QR }).check()
    await p.getByText('(no QR: cash on delivery)').waitFor()
    await fits(p, 'checkout')
    await btn(p, 'Place order and show QR').click()
    must(await loaded(p.getByAltText('Payment QR of Kathmandu Closet')), 'the buyer sees the QR')
    await p.getByText('This shop has no payment QR').waitFor()
    const number = (await p.locator('article h2').innerText()).trim()
    await p.getByLabel('Transaction ID').fill('TXN-111 222')
    await attach(p)
    await press(p, 'I have paid')
    await p.getByText('Payment pending verification').first().waitFor()

    await seller.goto(`${SITE}/seller/orders/${number}`)
    await seller.getByText('TXN111222').first().waitFor()
    must((await seller.getByRole('button', { name: 'Accept' }).count()) === 0, 'not accepted before it is paid')
    await press(seller, 'View screenshot')
    must(await loaded(seller.getByAltText('Payment screenshot')), 'the seller sees the screenshot')
    await press(seller, 'Reject payment')
    await seller.locator('dialog[open] input').fill('Not in my account.')
    await confirm(seller, 'Reject payment')
    await seller.getByText('You rejected it').waitFor()

    await p.goto(`${SITE}/account/orders`)
    const card = p.getByRole('article', { name: `Order ${number}` })
    await card.getByText('Not in my account.').waitFor()
    const send = async (id) => { await card.getByLabel('Transaction ID').fill(id); await card.getByRole('button', { name: 'I have paid' }).click() }
    await send('txn111222')
    await card.getByText('already used').waitFor()
    await send('TXN333444')
    await card.getByText('is checking your payment').waitFor()
    await seller.reload()
    await seller.getByText('TXN333444').first().waitFor()
    await press(seller, 'Confirm payment')
    await confirm(seller)
    await press(seller, 'Accept')
    await seller.getByText(`Order ${number}: accepted.`).waitFor()

    // A guest pays from the tracking page, and an admin sees the proof.
    await toBag(visitor, '17')
    await visitor.goto(`${SITE}/checkout`)
    await fill(visitor, guest('Guest Payer', '9812345673'))
    await visitor.getByRole('radio', { name: QR }).check()
    await btn(visitor, 'Place order and show QR').click()
    await visitor.getByText('Pay with the QR below').waitFor()
    const theirs = (await visitor.locator('article h2').innerText()).trim()
    await visitor.goto(`${SITE}/track`)
    await fill(visitor, { number: theirs, phone: '9812345673' })
    await press(visitor, 'Track order')
    await visitor.getByLabel('Transaction ID').fill('GUEST12345')
    await press(visitor, 'I have paid')
    await visitor.getByText('is checking your payment').waitFor()
    await demo(admin, 'Admin')
    await admin.goto(`${SITE}/admin/orders`)
    await admin.getByRole('row').filter({ hasText: theirs }).getByRole('button', { name: 'View' }).click()
    await admin.locator('dialog[open]').getByText('GUEST12345').waitFor()

    await seller.goto(`${SITE}/seller/qr`)
    await press(seller, 'Remove QR')
    await confirm(seller)
    await seller.getByText('You have no payment QR yet').waitFor()
    await toBag(p, '17')
    await p.goto(`${SITE}/checkout`)
    await p.getByRole('radio', { name: 'Cash on Delivery' }).waitFor()
    must((await p.getByRole('radio', { name: QR }).count()) === 0, 'QR is gone from the checkout')
    await Promise.all([seller, visitor, admin].map((page) => page.context().close()))
  },
})
