export const SITE = 'http://localhost:4319'
export const PICTURE = { name: 'picture.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') }

export const must = (ok, message) => { if (!ok) throw new Error(message) }
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
export const btn = (p, name) => p.locator('form').getByRole('button', { name, exact: true })
export const press = (p, name) => p.getByRole('button', { name, exact: true }).click()
export const fill = async (p, fields) => { for (const [id, value] of Object.entries(fields)) await p.fill(`#${id}`, value) }
export const fits = async (p, name) => must(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name} is wider than the screen`)
export const loaded = (img) => img.evaluate(async (i) => { await i.decode(); return i.naturalWidth > 0 })

const loginPage = (seller) => `${SITE}/login${seller ? '?type=seller' : ''}`
export async function signIn(p, email, password) {
  await p.goto(loginPage(/seller|pending|shop@/.test(email)))
  await fill(p, { email, password })
  await btn(p, 'Log in').click()
}
// who: the name of a demo account button, such as 'Customer'.
export async function demo(p, who) {
  await p.goto(loginPage(/eller/.test(who)))
  await btn(p, who).click()
  await btn(p, 'Log in').click()
  await p.waitForURL((url) => !url.pathname.includes('login'))
}
export async function signUp(p, email) {
  await p.goto(`${SITE}/register`)
  await fill(p, { name: 'Test Person', email, phone: '9811111111', password: 'first-pass', confirm: 'first-pass' })
  await btn(p, 'Create account').click()
  await p.waitForURL('**/account')
}
// Puts one product in the bag. id: its last two digits in the demo catalogue.
export async function toBag(p, id) {
  await p.goto(`${SITE}/product/ca7a100000000000000000${id}`)
  const add = p.getByRole('button', { name: 'Add to bag' }).first()
  await add.waitFor()
  await p.locator('main .chip:not([disabled])').last().click()
  await add.click()
  await p.locator('dialog[open]').getByText('Your bag (').waitFor()
}
export const bagTee = (p) => toBag(p, '05')
export const guest = (name, phone = '9812345671') => ({ name, phone, email: 'guest@x.test', line: 'Lakeside', city: 'Pokhara' })
