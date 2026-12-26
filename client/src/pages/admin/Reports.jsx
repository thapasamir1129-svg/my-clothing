import { useState } from 'react'
import { Link } from 'react-router-dom'
import Waiting from '../../components/Waiting.jsx'
import { Badge, Bars, Stats, Table } from '../../components/ui.jsx'
import { allPages } from '../../features/catalog/catalogSlice.js'
import { label, lastMonths, METHODS, toAdminOrder } from '../../features/orders/orders.js'
import { downloadCsv } from '../../lib/finance.js'
import { useApi } from '../../lib/useApi.js'
import { money, niceDate } from '../../lib/utils.js'
import { useStore } from '../../store/store.jsx'

const rupees = (paisa) => money(paisa / 100)

export function Overview() {
  const stats = useApi('/admin/stats')
  const recent = useApi('/admin/orders', { limit: 5 })
  if (!stats.data || !recent.data) return <Waiting on={stats.data ? recent : stats} title="The overview could not be loaded" />
  const { totals, todo, months } = stats.data
  const waiting = [[todo.applications, 'seller applications waiting', 'applications'], [todo.payouts, 'payout requests', 'payments'], [todo.refunds, 'refunds to send', 'refunds'], [todo.returns, 'return requests', 'refunds'], [todo.complaints, 'open messages', 'complaints']].filter(([n]) => n > 0)
  return (
    <div className="space-y-6">
      <Stats items={[['Total sales', rupees(totals.sales)], ['Commission earned (delivered orders)', rupees(totals.commission)], ['Total customers', totals.customers], ['Active sellers', totals.sellers], ['Total products', totals.products], ['Total orders', totals.orders]]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card"><h2 className="mb-2 text-lg">Needs attention</h2>
          {!waiting.length ? <p className="text-sm text-ink/60">Nothing is waiting.</p> : <ul className="space-y-1 text-sm">{waiting.map(([n, text, to]) => <li key={text}><Link className="underline" to={`/admin/${to}`}><b>{n}</b> {text}</Link></li>)}</ul>}</div>
        <Bars title="Sales in the last 6 months" data={lastMonths(months)} format={money} />
      </div>
      <div><h2 className="mb-2 text-xl">Recent orders</h2>
        <Table empty="No orders yet" head={['Order', 'Date', 'Shops', 'Total', 'Status']} rows={recent.data.map(toAdminOrder).map((o) => ({ key: o.id, cells: [o.id, niceDate(o.date), o.parts.map((p) => p.shop).join(', '), money(o.total), <Badge>{o.status}</Badge>] }))} /></div>
    </div>
  )
}

export function Reports() {
  const { attempt } = useStore()
  const stats = useApi('/admin/stats')
  const [busy, setBusy] = useState(false)
  // One line for each shop's part, so the amounts add up.
  const csv = async () => {
    setBusy(true)
    await attempt(async () => {
      const orders = (await allPages('/admin/orders')).map(toAdminOrder)
      downloadCsv('orders.csv', [['Order', 'Date', 'Customer', 'Shop', 'Status', 'Payment', 'Items total', 'Commission'], ...orders.flatMap((o) => o.parts.map((p) => [o.id, o.date, o.address.name, p.shop, p.status, p.payment, p.total.toFixed(2), p.commission.toFixed(2)]))])
    })
    setBusy(false)
  }
  if (!stats.data) return <Waiting on={stats} title="The reports could not be loaded" />
  const { months, shops, categories, statuses, methods, viewed } = stats.data
  const inRupees = (list) => list.map((x) => [x.name, x.sales / 100])
  return (
    <>
      <button className="btn btn-light mb-4" onClick={csv} disabled={busy}>Download orders as CSV</button>
      <div className="grid gap-4 lg:grid-cols-2">
        <Bars title="Sales in the last 12 months" data={lastMonths(months, 12)} format={money} />
        <Bars title="Commission in the last 12 months" data={lastMonths(months, 12, 'commission')} format={money} />
        <Bars title="Sales by shop" data={inRupees(shops)} format={money} />
        <Bars title="Sales by category" data={inRupees(categories)} format={money} />
        <Bars title="Shop orders by status" data={Object.entries(statuses).map(([s, n]) => [label(s), n]).sort((a, b) => b[1] - a[1])} />
        <Bars title="Payment methods used" data={methods.map((m) => [METHODS[m.method], m.count])} />
        <Bars title="Most viewed products" data={viewed.map((p) => [p.name, p.views])} />
      </div>
    </>
  )
}
