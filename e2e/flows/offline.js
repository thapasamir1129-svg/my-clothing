import { SITE, bagTee, btn, fill, guest, must } from '../helpers.js'

export default ({ api }) => ({
  'server asleep: says so, opens by itself, and never orders twice': async (p) => {
    await bagTee(p)
    await p.goto(`${SITE}/checkout`)
    await fill(p, guest('Guest Asleep'))
    await btn(p, 'Place order').and(p.locator(':enabled')).waitFor()
    await api.stop()
    let sent = 0
    p.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/orders/guest')) sent++ })
    await btn(p, 'Place order').click()
    await p.getByText('never ordered twice').waitFor()
    await p.waitForTimeout(4000) // longer than the pause between two tries of a page
    must(sent === 1, `the order was sent once, not ${sent} times`)

    await p.goto(`${SITE}/shop`)
    await p.getByText('The server is waking up').waitFor()
    api.start()
    await p.locator('main h1').waitFor()
    await p.getByRole('link', { name: /tee/i }).first().waitFor()
  },
})
