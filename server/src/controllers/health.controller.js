import { isDbReady } from '../config/db.js'

export async function getHealth(req, res) {
  const ready = await isDbReady()
  res.status(ready ? 200 : 503).json({ data: { status: ready ? 'ok' : 'unavailable', database: ready ? 'connected' : 'disconnected' } })
}
