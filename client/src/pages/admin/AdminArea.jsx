import { Link, useParams } from 'react-router-dom'
import { FiAlertCircle, FiBarChart2, FiBell, FiBox, FiCreditCard, FiHome, FiImage, FiLayers, FiRotateCcw, FiSettings, FiShoppingCart, FiStar, FiTag, FiUserCheck, FiUsers } from 'react-icons/fi'
import { useStore } from '../../store/store.jsx'
import DashboardLayout from '../../layouts/DashboardLayout.jsx'
import { Empty } from '../../components/ui.jsx'
import { Notifications } from '../Account.jsx'
import * as Sections from './Sections.jsx'
import * as Orders from './Orders.jsx'
import * as Reports from './Reports.jsx'
import * as Site from './Site.jsx'

const A = { ...Sections, ...Orders, ...Reports, ...Site }

const sections = {
  overview: ['Dashboard overview', FiHome, A.Overview], applications: ['Seller applications', FiUserCheck, A.Applications], sellers: ['Manage sellers', FiUsers, A.Sellers],
  customers: ['Manage customers', FiUsers, A.Customers], products: ['Manage products', FiBox, A.Products], categories: ['Manage categories', FiLayers, A.Categories],
  orders: ['Manage orders', FiShoppingCart, A.Orders], payments: ['Manage payments', FiCreditCard, A.Payments], refunds: ['Manage refunds', FiRotateCcw, A.Refunds],
  reviews: ['Manage reviews', FiStar, A.Reviews], banners: ['Manage banners', FiImage, A.Banners], coupons: ['Manage coupons', FiTag, A.CouponsPage],
  complaints: ['Messages and complaints', FiAlertCircle, A.Complaints], reports: ['Reports and analytics', FiBarChart2, A.Reports], notifications: ['Notifications', FiBell, null], settings: ['Website settings', FiSettings, A.Settings],
}

export default function AdminArea() {
  const { user } = useStore()
  const section = (useParams()['*'] || '').split('/').filter(Boolean)[0] || 'overview'
  if (user?.role !== 'admin') return (
    <div className="mx-auto max-w-md p-6"><Empty title="Admin panel" text="Only the marketplace admin can open this area."><Link className="btn btn-dark" to="/login" state={{ from: '/admin' }}>Log in</Link></Empty></div>
  )
  const current = sections[section] ? section : 'overview'
  const [title, , View] = sections[current]
  return (
    <DashboardLayout role="Admin" base="/admin" current={current} title={title} items={Object.entries(sections).map(([k, [label, Icon]]) => [k, label, Icon])}>
      {user.demo && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">You are using the shared demo admin. You can look at everything, but changes are refused and visitors' personal details are hidden.</p>}
      {View ? <View /> : <Notifications />}
    </DashboardLayout>
  )
}
