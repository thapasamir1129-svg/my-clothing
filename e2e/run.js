// Browser checks: the built website and the real server, on a temporary database on this computer.
// Uses the installed Chrome. BROWSER=msedge uses Edge.   npm test                 everything
//                                                        npm test -- "guest buys"  only checks with that in their name
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { randomBytes } from 'node:crypto'
import { mkdirSync, rmSync } from 'node:fs'
import { freemem } from 'node:os'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { startLocalDb } from '../server/tests/local-db.js'
import { PAY_URL } from './fakepay.js'
import { SITE, wait } from './helpers.js'

const here = import.meta.dirname, root = path.dirname(here), out = path.join(here, 'results'), site = path.join(here, 'site')
const API = 'http://localhost:5100', AT_ONCE = 4 // more pages at once make a small computer too slow
const only = process.argv[2] && new RegExp(process.argv[2], 'i')
const vite = path.join(root, 'client/node_modules/vite/bin/vite.js')
const env = { ...process.env, NODE_ENV: 'development', PORT: '5100', SITE, API_URL: API, PAY_SITE: PAY_URL, JWT_SECRET: randomBytes(32).toString('hex') }
const started = new Set()
let passed = 0, failed = 0, crashed = 0, browser, db

function run(args, { cwd = here, extra } = {}) {
  const child = spawn(process.execPath, args, { cwd, env: { ...env, ...extra } })
  child.log = ''
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (text) => { child.log += text })
  started.add(child.on('exit', () => started.delete(child)))
  return child
}
const finish = (child, name) => new Promise((resolve, reject) => child.on('exit', (code) => (code ? reject(new Error(`${name} failed:\n${child.log}`)) : resolve())))
const mongoose = createRequire(path.join(root, 'server/package.json'))('mongoose')
const stop = (child) => new Promise((resolve) => { child.on('exit', resolve); child.kill() })
const load = async (name) => (await import(`./flows/${name}.js`)).default

async function check(name, flow) {
  const context = await browser.newContext(), page = await context.newPage(), problems = new Set()
  page.setDefaultTimeout(20_000)
  page.on('pageerror', (e) => problems.add(e.message))
  // Something the website's own security rules (client/vercel.json) refused to load or send.
  let blocked = ''
  page.on('console', (m) => { if (/Content Security Policy/.test(m.text())) blocked ||= m.text() })
  let result = 'PASS'
  try {
    await flow(page, context)
    if (blocked) throw new Error(`Blocked by the security headers: ${blocked}`)
    passed++
  } catch (e) {
    failed++
    result = `FAIL ${e.message}`
    await page.screenshot({ path: path.join(out, `${name.replace(/[^a-z0-9]+/gi, '-')}.png`) }).catch(() => {})
  }
  console.log(`${result.slice(0, 500)}  ${name}${problems.size ? `\n  page errors: ${[...problems].join(' | ').slice(0, 300)}` : ''}`)
  await context.close().catch(() => {})
}

// One server with its own database and demo data, and the flows that use it.
async function group(name, files, { extra = {}, last } = {}) {
  let server
  const MONGODB_URI = db.uri(`browser-${name}`)
  // Makes the server's job ask the payment site again now, instead of in a few minutes.
  const recheckPayments = async () => {
    const connection = await mongoose.createConnection(MONGODB_URI).asPromise()
    await connection.collection('payments').updateMany({ status: 'started' }, { $set: { checkedAt: null } })
    await connection.close()
    await wait(4500)
  }
  const tools = { browser, recheckPayments, api: { get log() { return server.log }, stop: () => stop(server), start: () => { server = run(['server.js'], { extra: { MONGODB_URI, ...extra } }) } } }
  const flows = Object.entries(Object.assign({}, ...(await Promise.all(files.map(load))).map((make) => make(tools)))).filter(([n]) => !only || only.test(n))
  const after = last && Object.entries((await load(last))(tools)).filter(([n]) => !only || only.test(n))
  if (!flows.length && !after?.length) return
  await finish(run(['scripts/seed.js'], { cwd: path.join(root, 'server'), extra: { MONGODB_URI } }), 'Adding demo data')
  server = run(['server.js'], { extra: { MONGODB_URI, ...extra } })
  for (let i = 0; !(await fetch(`${SITE}/api/v1/health`).catch(() => ({}))).ok; i++) {
    if (i > 80) throw new Error(`The server did not start:\n${server.log}`)
    await wait(250)
  }
  const queue = [...flows]
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) await check(...queue.shift()) }))
  for (const flow of after || []) await check(...flow)
  if (started.has(server)) await stop(server)
}

async function stopAll() {
  await Promise.race([browser?.close().catch(() => {}), wait(5000)])
  for (const child of started) child.kill()
  await db?.stop().catch(() => {})
}
process.once('SIGINT', async () => { await stopAll(); process.exit(1) })

const begun = Date.now()
try {
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out)
  ;[db, browser] = await Promise.all([
    startLocalDb(), chromium.launch({ channel: process.env.BROWSER || 'chrome' }),
    finish(run([vite, 'build', '--outDir', site, '--emptyOutDir'], { cwd: path.join(root, 'client'), extra: { NODE_ENV: 'production' } }), 'Building the website'),
  ])
  // Records Chrome's own code when a tab crashes. See "Browser tab crash" in PROGRESS.md.
  const cdp = await browser.newBrowserCDPSession()
  cdp.on('Target.targetCrashed', (e) => { crashed++; console.log(`TAB CRASH ${e.status}, code ${e.errorCode}, at ${new Date().toTimeString().slice(0, 8)}, ${Math.round(freemem() / 1e6)} MB free`) })
  await cdp.send('Target.setDiscoverTargets', { discover: true })
  run([vite, 'preview', '--port', new URL(SITE).port, '--strictPort', '--outDir', site], { cwd: path.join(root, 'client') })

  await group('shop', ['cash', 'login', 'account', 'orders', 'seller', 'admin', 'shopping'], { last: 'offline' })
  await group('payments', ['payments', 'qr'], { extra: { ONLINE_PAYMENTS: '1' }, last: 'provider-down' })
  await group('demo', ['demo'], { extra: { DEMO_LIMITS: '1' } })
} catch (e) { failed++; console.error(e.message) } finally { await stopAll() }
console.log(`\n${passed} passed, ${failed} failed, ${crashed} tab crashes, ${Math.round((Date.now() - begun) / 1000)} seconds${failed ? `. Pictures are in ${out}` : ''}`)
process.exit(failed || !passed ? 1 : 0)
