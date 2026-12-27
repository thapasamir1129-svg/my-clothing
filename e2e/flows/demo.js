import { SITE, btn, demo, fill, guest, must, toBag } from '../helpers.js'

// With the limits that are always on in production.
export default ({ browser }) => ({
  'demo admin: looks, changes nothing, sees no visitor details': async (p) => {
    await toBag(p, '05')
    await p.goto(SITE + '/checkout')
    await p.getByText('This is a demo shop.').waitFor()
    await fill(p, guest('Real Visitor'))
    await btn(p, 'Place order').click()
    await p.getByText('Your order is placed').waitFor()
    const number = p.url().match(/MC-\d+/)[0]
    const a = await (await browser.newContext()).newPage()
    a.setDefaultTimeout(20_000)
    await demo(a, 'Admin')
    await a.goto(SITE + '/admin/orders')
    await a.getByText('You are using the shared demo admin.').waitFor()
    await a.getByText(number).first().waitFor()
    const text = await a.locator('main').innerText()
    must(text.includes('hidden in the demo') && !/Real Visitor|9812345671|guest@x/.test(text), 'visitor details are hidden')
    must(text.includes('Sita Sharma'), 'the made-up customers stay readable')
    for (const page of ['', '/customers', '/sellers', '/applications', '/products', '/complaints', '/refunds', '/payments', '/reports', '/settings']) {
      await a.goto(SITE + '/admin' + page)
      await a.locator('main h1').waitFor()
      must(!(await a.getByText('This page could not be opened').count()), page + ' opens')
    }
    await a.goto(SITE + '/admin/settings')
    await a.getByRole('button', { name: /^Save/ }).first().click()
    await a.getByText('cannot change anything').waitFor()
    await a.context().close()
  },
  'demo seller: looks and changes nothing': async (p) => {
    await demo(p, 'Seller')
    for (const page of ['/orders', '/products', '/reviews', '/profile']) {
      await p.goto(SITE + '/seller' + page)
      await p.getByText('You are using the shared demo seller.').waitFor()
    }
    await p.getByRole('main').getByRole('button', { name: /^Save/ }).first().click()
    await p.locator('.toasts p').getByText('cannot change anything').waitFor()
  },
})
