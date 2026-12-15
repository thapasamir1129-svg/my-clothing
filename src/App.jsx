import { useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import ShopLayout from './components/ShopLayout.jsx'
import { Empty } from './components/ui.jsx'
import Home from './pages/Home.jsx'
import Catalog from './pages/Catalog.jsx'
import ProductPage from './pages/ProductPage.jsx'
import Cart from './pages/Cart.jsx'
import Checkout, { Payment } from './pages/Checkout.jsx'
import Auth from './pages/Auth.jsx'
import Account, { Wishlist } from './pages/Account.jsx'
import { Compare, Contact, Faq, Page } from './pages/Info.jsx'
import SellerRegister from './pages/seller/Register.jsx'
import SellerArea from './pages/seller/SellerArea.jsx'
import AdminArea from './pages/admin/AdminArea.jsx'

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

export default function App() {
  return (
    <>
      <ScrollTop />
      <Routes>
        <Route element={<ShopLayout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Catalog />} />
          <Route path="category/:name" element={<Catalog />} />
          <Route path="product/:id" element={<ProductPage />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="payment/:ids" element={<Payment />} />
          <Route path="login" element={<Auth mode="login" />} />
          <Route path="register" element={<Auth mode="register" />} />
          <Route path="forgot-password" element={<Auth mode="forgot" />} />
          <Route path="account" element={<Account />} />
          <Route path="account/:tab" element={<Account />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="compare" element={<Compare />} />
          <Route path="faq" element={<Faq />} />
          <Route path="contact" element={<Contact />} />
          <Route path="about" element={<Page id="about" />} />
          <Route path="privacy" element={<Page id="privacy" />} />
          <Route path="terms" element={<Page id="terms" />} />
          <Route path="seller/register" element={<SellerRegister />} />
          <Route path="*" element={<Empty title="Page not found" text="That address does not exist."><Link className="btn btn-dark" to="/">Go home</Link></Empty>} />
        </Route>
        <Route path="seller/*" element={<SellerArea />} />
        <Route path="admin/*" element={<AdminArea />} />
      </Routes>
    </>
  )
}
