import { useSelector } from 'react-redux'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { FiBell, FiBox, FiDollarSign, FiGrid, FiHelpCircle, FiHome, FiLayers, FiPercent, FiPlusSquare, FiSettings, FiShoppingCart, FiStar, FiTag, FiTrendingUp, FiUser, FiCreditCard, FiMaximize } from 'react-icons/fi'
import { api } from '../../api/client.js'
import { useCatalogActions } from '../../features/catalog/useCatalogActions.js'
import { useStore } from '../../store/store.jsx'
import DashboardLayout from '../../layouts/DashboardLayout.jsx'
import { Loading } from '../../components/Waiting.jsx'
import { Badge, Empty, Field, Submit, useForm } from '../../components/ui.jsx'
import * as S from './Sections.jsx'
import { DEMO } from '../../lib/live.js'

const sections = {
  overview: ['Overview', FiHome], 'add-product': ['Add new product', FiPlusSquare], products: ['My products', FiBox], inventory: ['Manage inventory', FiLayers],
  orders: ['Manage orders', FiShoppingCart], analytics: ['Sales analytics', FiTrendingUp], revenue: ['Revenue reports', FiDollarSign], discounts: ['Discounts and offers', FiPercent],
  coupons: ['Coupon management', FiTag], reviews: ['Customer reviews', FiStar], payments: ['Payment history', FiCreditCard], payout: ['Payout information', FiGrid], qr: ['Payment QR', FiMaximize],
  profile: ['Store profile', FiUser], notifications: ['Notifications', FiBell], support: ['Customer support', FiHelpCircle], settings: ['Settings', FiSettings],
}

function Status({ shop }) {
  const { user, logOut } = useStore()
  const { send } = useCatalogActions()
  const go = useNavigate()
  const form = useForm({ shopName: shop.shopName, address: shop.address, pan: shop.pan, description: shop.description }, { shopName: 'required', address: 'required', pan: 'pan', description: 'required' })
  const resubmit = (v) => send(() => api.post('/seller/resubmit', v), 'Application resubmitted.', form)
  const rejected = shop.status === 'Rejected'
  const steps = [['Application submitted', true], ['Verification pending', !rejected], [rejected ? 'Rejected' : 'Approved', rejected]]
  return (
    <div className="mx-auto max-w-2xl py-10">
      <h1 className="text-3xl">{rejected ? 'Application rejected' : 'Application submitted'}</h1>
      <ol className="my-5 grid grid-cols-3 gap-2 text-sm">
        {steps.map(([t, on], i) => <li key={t} className={`border-t-4 pt-1 ${on || (i === 1 && !rejected) ? 'border-ink' : 'border-ink/15'}`}>{t}</li>)}
      </ol>
      <div className="card space-y-3 text-sm">
        <p>Shop: <b>{shop.shopName}</b> · Status: <Badge>{rejected ? 'Rejected' : 'Pending'}</Badge></p>
        {!rejected && <>
          <p>An admin is checking your PAN number and shop details. Once approved you can add products and take orders. You can log in again at any time to see the result.</p>
          {DEMO && <p className="text-ink/60">Demo tip: log in as the admin (admin@myclothing.test) and open Seller applications to approve it.</p>}
        </>}
        {rejected && <>
          <p className="rounded-xl bg-red-50 p-3 text-red-800">Reason from the admin: {shop.note || 'No reason was given.'}</p>
          <p>Fix the details below and resubmit. Your account stays active.</p>
          <form noValidate onSubmit={form.submit(resubmit)} className="space-y-3">
            <Field form={form} name="shopName" label="Shop name" /><Field form={form} name="address" label="Shop address" />
            <Field form={form} name="pan" label="PAN number" /><Field form={form} name="description" label="Business description" rows={3} />
            <Submit form={form}>Resubmit application</Submit>
          </form>
        </>}
        <p className="flex flex-wrap items-center gap-3 text-ink/60">Logged in as {user.email}. <Link to="/" className="underline">Back to store</Link>
          <button className="btn btn-light btn-sm" onClick={async () => { if (await logOut()) go('/') }}>Log out</button></p>
      </div>
    </div>
  )
}

export default function SellerArea() {
  const { user, shop, catalog } = useStore()
  const { status } = useSelector((s) => s.catalog)
  const parts = (useParams()['*'] || '').split('/').filter(Boolean)
  const [section = 'overview', id] = parts
  const { pathname } = useLocation()

  if (user?.role !== 'seller') return (
    <div className="mx-auto max-w-md p-6"><Empty title="Seller area" text="Log in with a seller account, or apply to become a seller.">
      <div className="flex justify-center gap-2"><Link className="btn btn-dark" to="/login?type=seller" state={{ from: pathname }}>Log in</Link><Link className="btn btn-light" to="/register?type=seller">Register as Seller</Link></div></Empty></div>
  )
  if (!shop) return (
    <div className="mx-auto max-w-md p-6">{status === 'loading' ? <Loading />
      : status === 'failed' ? <Empty title="Your shop could not be loaded" text="Check your connection, then reload the page." />
        : <Empty title="No seller application found" text="This account has no shop yet."><Link className="btn btn-dark" to="/register?type=seller">Apply for a shop</Link></Empty>}</div>
  )
  if (shop.status !== 'Approved') return <Status shop={shop} />

  const open = Object.keys(sections).filter((k) => k !== 'qr' || catalog.qrEnabled)
  const current = open.includes(section) ? section : 'overview'
  const title = section === 'orders' && id ? `Order ${id}` : section === 'add-product' && id ? 'Edit product' : sections[current][0]
  const views = {
    overview: <S.Overview />, 'add-product': <S.AddProduct id={id} />, products: <S.Products />, inventory: <S.Inventory />, orders: id ? <S.OrderDetail id={id} /> : <S.Orders />,
    analytics: <S.Analytics />, revenue: <S.Revenue />, discounts: <S.Discounts />, coupons: <S.CouponsPage />, reviews: <S.Reviews />, payments: <S.Payments />,
    payout: <S.Payout />, qr: <S.PaymentQr />, profile: <S.StoreProfile />, notifications: <S.Notifications />, support: <S.Support />, settings: <S.Password />,
  }
  return (
    <DashboardLayout role="Seller" base="/seller" current={current} title={title} badge={<Badge>Approved</Badge>}
      items={open.map((k) => [k, ...sections[k]])}>
      {user.demo && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">You are using the shared demo seller. You can look at everything, but changes are refused and buyers' personal details are hidden.</p>}
      <p className="mb-4 text-sm text-ink/60">{shop.shopName}</p>
      {views[current]}
    </DashboardLayout>
  )
}
