// Stand-in for eSewa and Khalti. Follows their documented fields; checks eSewa's signature like the real one.
import http from 'node:http'
import { createHmac, randomBytes } from 'node:crypto'
export const PAY_URL = 'http://localhost:4400',
  SECRET = 'stand-in-secret'
const es = new Map(),
  kh = new Map()
let down = false
export const startFakePay = () =>
  http
    .createServer(async (q, r) => {
      let b = ''
      for await (const c of q) b += c
      const u = new URL(q.url, 'http://localhost:4400'),
        json = (x, s = 200) => {
          r.writeHead(s, { 'content-type': 'application/json' })
          r.end(JSON.stringify(x))
        },
        page = (h) => {
          r.writeHead(200, { 'content-type': 'text/html' })
          r.end(h)
        },
        go = (to) => {
          r.writeHead(302, { location: to })
          r.end()
        }
      if (u.pathname === '/down') {
        down = u.searchParams.get('on') === '1'
        return json({ down })
      }
      if (u.pathname === '/khalti-paid-all') {
        for (const p of kh.values())
          if (p.status === 'Initiated') {
            p.status = 'Completed'
            p.txn = 'K' + randomBytes(4).toString('hex')
          }
        return json({})
      }
      if (down) return json({ error: 'down' }, 503)
      if (u.pathname === '/esewa/form') {
        const f = Object.fromEntries(new URLSearchParams(b))
        const sig = createHmac('sha256', SECRET)
          .update(
            f.signed_field_names
              .split(',')
              .map((n) => n + '=' + f[n])
              .join(','),
          )
          .digest('base64')
        if (sig !== f.signature) return json({ code: 'ES104', message: 'Invalid payload signature.' }, 400)
        es.set(f.transaction_uuid, { ...f, status: 'PENDING' })
        return page(
          `<h1>eSewa test</h1><p>Rs ${f.total_amount}</p><a href="/esewa/pay?id=${f.transaction_uuid}">Pay now</a> <a href="/esewa/cancel?id=${f.transaction_uuid}">Cancel</a>`,
        )
      }
      if (u.pathname === '/esewa/pay') {
        const p = es.get(u.searchParams.get('id'))
        p.status = 'COMPLETE'
        p.ref = '0' + randomBytes(3).toString('hex').toUpperCase()
        return go(p.success_url + '?data=' + Buffer.from(JSON.stringify({ status: 'COMPLETE' })).toString('base64'))
      }
      if (u.pathname === '/esewa/cancel') {
        const p = es.get(u.searchParams.get('id'))
        p.status = 'CANCELED'
        return go(p.failure_url)
      }
      if (u.pathname === '/esewa/status') {
        const p = es.get(u.searchParams.get('transaction_uuid'))
        return json({
          product_code: 'EPAYTEST',
          transaction_uuid: u.searchParams.get('transaction_uuid'),
          total_amount: Number(u.searchParams.get('total_amount')),
          status: p && p.total_amount === u.searchParams.get('total_amount') ? p.status : 'NOT_FOUND',
          ref_id: p?.ref ?? null,
        })
      }
      if (q.headers.authorization !== `Key ${SECRET}` && u.pathname.startsWith('/khalti/epayment'))
        return json({ detail: 'Invalid token.', status_code: 401 }, 401)
      if (u.pathname === '/khalti/epayment/initiate/') {
        const f = JSON.parse(b),
          id = randomBytes(8).toString('hex')
        kh.set(id, { ...f, status: 'Initiated' })
        return json({ pidx: id, payment_url: 'http://localhost:4400/khalti/page?pidx=' + id, expires_in: 1800 })
      }
      if (u.pathname === '/khalti/epayment/lookup/') {
        const id = JSON.parse(b).pidx,
          p = kh.get(id)
        return p
          ? json(
              { pidx: id, total_amount: p.amount, status: p.status, transaction_id: p.txn ?? null, fee: 0, refunded: false },
              p.status === 'User canceled' ? 400 : 200,
            )
          : json({ detail: 'Not found.' }, 404)
      }
      const id = u.searchParams.get('pidx'),
        k = kh.get(id)
      if (u.pathname === '/khalti/page')
        return page(
          `<h1>Khalti test</h1><p>${k.amount} paisa</p><a href="/khalti/pay?pidx=${id}">Pay now</a> <a href="/khalti/cancel?pidx=${id}">Cancel</a>`,
        )
      if (u.pathname === '/khalti/pay') {
        k.status = 'Completed'
        k.txn = 'K' + randomBytes(4).toString('hex')
        return go(`${k.return_url}?pidx=${id}&status=Completed&mobile=98XXXXX904`)
      }
      if (u.pathname === '/khalti/cancel') {
        k.status = 'User canceled'
        return go(`${k.return_url}?pidx=${id}&status=User%20canceled`)
      }
      json({}, 404)
    })
    .listen(4400)
