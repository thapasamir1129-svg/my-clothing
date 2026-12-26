import { SITE, must, wait, btn, signIn, demo, signUp } from '../helpers.js'

export default ({ browser, api }) => ({
  'register, reload, edit, log out': async (p) => {
    await signUp(p, 'new@x.test')
    await p.reload()
    await p.getByText('new@x.test').waitFor()
    await p.getByRole('button', { name: 'Edit profile' }).click()
    await p.fill('#name', 'Changed Name')
    await p.getByRole('button', { name: 'Save changes' }).click()
    await p.getByText('Profile saved.').waitFor()
    await p.reload()
    await p.getByText('Changed Name').first().waitFor()
    await p.getByRole('button', { name: 'Logout' }).click()
    await p.getByRole('button', { name: 'Confirm' }).click()
    await p.getByText('Logged out.').waitFor()
    await p.goto(SITE + '/account')
    await p.getByText('Log in as a customer').waitFor()
  },
  'email already used': async (p) => {
    await p.goto(SITE + '/register')
    for (const [k, v] of Object.entries({
      name: 'X',
      email: 'customer@myclothing.test',
      phone: '9811111111',
      password: 'first-pass',
      confirm: 'first-pass',
    }))
      await p.fill('#' + k, v)
    await btn(p, 'Create account').click()
    await p.locator('#email-error').getByText('already exists').waitFor()
  },
  'login renews itself': async (p, c) => {
    await demo(p, 'Customer')
    await c.clearCookies({ name: 'mc_access' })
    await p.goto(SITE + '/account/orders')
    await p.getByRole('article', { name: /MC-20/ }).first().waitFor()
    must(
      (await c.cookies()).some((k) => k.name === 'mc_access'),
      'no new cookie',
    )
    must((await p.evaluate(() => document.cookie)) === '', 'cookies readable by scripts')
  },
  'change password': async (p) => {
    await signUp(p, 'pw@x.test')
    await p.goto(SITE + '/account/password')
    const go = async (cur) => {
      await p.fill('#current', cur)
      await p.fill('#password', 'second-pass')
      await p.fill('#confirm', 'second-pass')
      await btn(p, 'Change password').click()
    }
    await go('wrong')
    await p.locator('#current-error').waitFor()
    await go('first-pass')
    await p.getByText('Password changed.').waitFor()
  },
  'forgot password by link': async (p) => {
    await signUp(p, 'forgot@x.test')
    await p.context().clearCookies()
    await p.goto(SITE + '/forgot-password')
    await p.fill('#email', 'forgot@x.test')
    await btn(p, 'Send reset link').click()
    await p.getByText('we have sent it a link').waitFor()
    let m
    for (let i = 0; i < 40 && !(m = api.log.match(/http\S+reset-password#\w+/)); i++) await wait(200)
    await p.goto(m[0])
    await p.fill('#password', 'third-pass')
    await p.fill('#confirm', 'third-pass')
    await btn(p, 'Save new password').click()
    await p.waitForURL('**/login')
    await signIn(p, 'forgot@x.test', 'third-pass')
    await p.waitForURL('**/account')
  },
  'admin suspends a customer': async (p) => {
    const c2 = await browser.newContext(),
      v = await c2.newPage()
    await signUp(v, 'victim@x.test')
    await demo(p, 'Admin')
    await p.goto(SITE + '/admin/customers')
    const row = p.getByRole('row').filter({ hasText: 'victim@x.test' })
    await row.getByRole('button', { name: 'Suspend' }).click()
    await p.getByRole('button', { name: 'Confirm' }).click()
    await row.getByText('Suspended').waitFor()
    await v.goto(SITE + '/account')
    await v.getByText('Log in as a customer').waitFor()
    await signIn(v, 'victim@x.test', 'first-pass')
    await v.locator('#email-error').getByText('This account is suspended').waitFor()
    await p.goto(SITE + '/admin/sellers')
    await p.getByRole('row').filter({ hasText: 'Kathmandu Closet' }).getByRole('button', { name: 'Suspend' }).waitFor()
    await c2.close()
  },
  'customer cannot open admin': async (p) => {
    await demo(p, 'Customer')
    await p.goto(SITE + '/admin')
    await p.getByText('Only the marketplace admin').waitFor()
    await p.reload()
    await p.getByText('Only the marketplace admin').waitFor()
  },
  'old browser data is cleared': async (p) => {
    await p.addInitScript(() => {
      if (!sessionStorage.once) {
        sessionStorage.once = 1
        localStorage['my-clothing-db-v1'] = '{"version":3}'
      }
    })
    await p.goto(SITE)
    await p.getByRole('heading', { name: 'New in', exact: true }).waitFor()
    must(await p.evaluate(() => !localStorage['my-clothing-db-v1']), 'old key left')
  },
})
