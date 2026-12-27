import { lazy, Suspense, useEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { useStore } from './store/store.jsx'
import ShopLayout from './layouts/ShopLayout.jsx'
import PageError from './components/PageError.jsx'
import { Loading } from './components/Waiting.jsx'
import { Empty, useTitle } from './components/ui.jsx'
import Home from './pages/Home.jsx'
import Catalog from './pages/Catalog.jsx'
import ProductPage from './pages/ProductPage.jsx'

// Home, the shop and product pages come with the first load. Every other page loads when it is opened.
const page = (load, name = 'default') => lazy(async () => ({ default: (await load())[name] }))
const Cart = page(() => import('./pages/Cart.jsx'))
const checkout = () => import('./pages/Checkout.jsx')
const Checkout = page(checkout), Placed = page(checkout, 'Placed')
const PaymentResult = page(() => import('./pages/PaymentResult.jsx'))
const Auth = page(() => import('./pages/Auth.jsx'))
const account = () => import('./pages/Account.jsx')
const Account = page(account), Wishlist = page(account, 'Wishlist')
const info = () => import('./pages/Info.jsx')
const Contact = page(() => import('./pages/Contact.jsx'))
const [Compare, Delivery, Faq, Page, Sizes, TrackOrder] = ['Compare', 'Delivery', 'Faq', 'Page', 'Sizes', 'TrackOrder'].map((name) => page(info, name))
const SellerArea = lazy(() => import('./pages/seller/SellerArea.jsx'))
const AdminArea = lazy(() => import('./pages/admin/AdminArea.jsx'))

const titles = { cart: 'Your bag', checkout: 'Checkout', 'order-placed': 'Order placed', payment: 'Payment', login: 'Log in', register: 'Create account', 'forgot-password': 'Forgot password', 'reset-password': 'Choose a new password', account: 'My account', wishlist: 'Wishlist', compare: 'Compare', faq: 'FAQ', contact: 'Contact us', about: 'About us', privacy: 'Privacy policy', terms: 'Terms and conditions', track: 'Track an order', delivery: 'Delivery and returns', 'size-guide': 'Size guide', seller: 'Seller', admin: 'Admin' }
// These pages depend on who is signed in, so they wait for the server's answer. The rest of the shop does not.
const needsAccount = new Set(['checkout', 'order-placed', 'payment', 'login', 'register', 'account', 'wishlist', 'seller', 'admin'])
function Titled({ name, children }) {
  useTitle(titles[name] || 'Page not found')
  const { accountReady } = useStore()
  return accountReady || !needsAccount.has(name) ? children : <Loading />
}

function ScrollTop() {
  // Only for new pages: the back button keeps your place, and changing a filter does not jump.
  const { key } = useLocation()
  const type = useNavigationType()
  useEffect(() => { if (type === 'PUSH') window.scrollTo(0, 0) }, [key])
  return null
}

export default function App() {
  const { pathname } = useLocation()
  return (
    <>
      <ScrollTop />
      <PageError path={pathname}>
      <Suspense fallback={<p className="p-10 text-center">Loading…</p>}>
      <Routes>
        <Route element={<ShopLayout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Catalog />} />
          <Route path="category/:name" element={<Catalog />} />
          <Route path="product/:id" element={<ProductPage />} />
          <Route path="cart" element={<Titled name="cart"><Cart /></Titled>} />
          <Route path="checkout" element={<Titled name="checkout"><Checkout /></Titled>} />
          <Route path="order-placed/:number" element={<Titled name="order-placed"><Placed /></Titled>} />
          <Route path="payment/:key" element={<Titled name="payment"><PaymentResult /></Titled>} />
          <Route path="login" element={<Titled name="login"><Auth mode="login" /></Titled>} />
          <Route path="register" element={<Titled name="register"><Auth mode="register" /></Titled>} />
          <Route path="forgot-password" element={<Titled name="forgot-password"><Auth mode="forgot" /></Titled>} />
          <Route path="reset-password" element={<Titled name="reset-password"><Auth mode="reset" /></Titled>} />
          <Route path="account" element={<Titled name="account"><Account /></Titled>} />
          <Route path="account/:tab" element={<Titled name="account"><Account /></Titled>} />
          <Route path="wishlist" element={<Titled name="wishlist"><Wishlist /></Titled>} />
          <Route path="compare" element={<Titled name="compare"><Compare /></Titled>} />
          <Route path="faq" element={<Titled name="faq"><Faq /></Titled>} />
          <Route path="contact" element={<Titled name="contact"><Contact /></Titled>} />
          <Route path="track" element={<Titled name="track"><TrackOrder /></Titled>} />
          <Route path="delivery" element={<Titled name="delivery"><Delivery /></Titled>} />
          <Route path="size-guide" element={<Titled name="size-guide"><Sizes /></Titled>} />
          <Route path="about" element={<Titled name="about"><Page id="about" /></Titled>} />
          <Route path="privacy" element={<Titled name="privacy"><Page id="privacy" /></Titled>} />
          <Route path="terms" element={<Titled name="terms"><Page id="terms" /></Titled>} />
          <Route path="seller/register" element={<Navigate to="/register?type=seller" replace />} />
          <Route path="*" element={<Titled name="*"><Empty title="Page not found" text="That address does not exist."><Link className="btn btn-dark" to="/">Go home</Link></Empty></Titled>} />
        </Route>
        <Route path="seller/*" element={<Titled name="seller"><SellerArea /></Titled>} />
        <Route path="admin/*" element={<Titled name="admin"><AdminArea /></Titled>} />
      </Routes>
      </Suspense>
      </PageError>
    </>
  )
}
