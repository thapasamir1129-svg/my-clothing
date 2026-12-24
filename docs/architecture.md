# Architecture


## Starting point
- `OneDrive\Desktop\clothing` already has a React 19 + Tailwind 4 storefront, seller area and admin area.
- All of its data lives in localStorage. There is no server, passwords are not securely hashed, and payments are only screens.
- I would keep the UI and routes, and replace `store.jsx` and `actions.js` with a real API.
- **Before anything else:** 20 changed files, plus several new ones, are not committed. Commit them, and keep the GitHub repo `my-clothing`.

## Decisions (approved as recommended)
1. **Reuse or rebuild?** I recommend reusing the current UI and restyling it where needed.
2. **Folder:** I recommend a fresh clone in `C:\dev\my-clothing`, because OneDrive syncing `node_modules` is slow and can lock files.
3. **Guest checkout:** the current site has it but your brief doesn't mention it. I recommend keeping it.
4. **Commission:** 10% by default, as now. Admin can override it per seller.
5. **Coupons:** the seller pays for shop coupons and the platform pays for sitewide ones. Today sellers pay for both.
6. **Payouts:** admin transfers the money and records it. Earnings unlock 7 days after delivery, matching the return window.

## Requirements and scope
- **Customer:** browse, filter, cart, wishlist, checkout, tracking, returns, and reviews of delivered items only.
- **Seller:** apply, wait for approval, then manage products, stock, own sub-orders, earnings and shop profile.
- **Admin:** approvals, moderation, categories, orders, refunds, payouts, complaints, suspensions and reports.
- Admin accounts come from a seed script, never from public registration.
- **After the core works:** compare, product questions, back-in-stock alerts and banners from the current site.
- **Not included:** live bank payments (no provider chosen), automatic payouts, courier integration.

## System architecture
- One repo: `client/` (Vite) and `server/` (Express).
- Server request path: route → validation → auth and role check → controller → service → Mongoose model.
- Business rules live in services, so they can be tested without HTTP.
- `client/src`: `app/` (Redux store), `api/` (Axios), `features/`, `components/`, `layouts/`, `pages/`.
- `server/src`: `config/`, `models/`, `routes/`, `controllers/`, `services/`, `middleware/`, `validators/`, `jobs/`, `sockets/`.
- Redux Toolkit holds auth, cart and fetched data. React Hook Form holds form state.
- Vercel forwards `/api` to Render, so login cookies stay first-party and Safari does not block them.
- Socket.IO connects straight to Render with a short-lived ticket. Notifications are also saved in MongoDB.
- Product images go to Cloudinary. Seller verification files use private storage with expiring links.

## Database design
- Money is stored as whole paisa to avoid rounding errors.
- **User:** role, unique email, password hash, status. **Session:** hashed refresh token with expiry.
- **Address:** belongs to a user, and is copied into each order so later edits don't change history.
- **Seller:** unique user, unique shop slug, PAN, documents, status, commission override.
- **Category:** parent, unique slug. **Product:** seller, category, brand, images, status, rating, sold count.
- **Product variants:** each colour and size has its own unique SKU and stock. Price and discount belong to the whole product.
- **Cart** and **Wishlist:** one per user. Guest carts stay in the browser as IDs and quantities, then merge at login.
- **Order (parent):** unique order number, customer, address copy, totals, coupon, delivery fee, payment status.
- **SubOrder:** order, seller, item copies with prices paid, fulfillment status, history. Unique on order + seller.
- **Payment:** order, provider, amount, status, unique provider reference, unique idempotency key.
- **Commission:** one per sub-order, storing the rate used, commission and net earnings.
- **Payout:** seller, amount, commissions covered, transfer reference, status.
- **Review:** unique on user + product, linked to a delivered sub-order. **Coupon:** unique code, limits, dates.
- **Notification:** user, type, read flag, indexed by user + date.
- **Added to your list:** Session, ReturnRequest, Complaint, Subscriber, Settings, AuditLog.
- **Main indexes:** product text search; category + status + price; seller + status; sub-order seller + date.

## Shops and products
- Shops apply, and an admin approves or rejects them with a reason. Only approved shops can sell.
- Shoppers see a product only if it is not hidden, and its shop is approved and not suspended.
- Only the last 4 digits of a bank account are stored. Phase 10 decides how to keep full numbers safely for payouts.
- PAN certificates are not collected yet. They need private file storage.
- Photos go straight from the browser to Cloudinary, using a signature that only allows the seller's own folder.

## Shopping
- The server searches, filters, counts, sorts and pages. A search word matches the start of a word in a product, brand, colour, category or shop name.
- Size, colour and "in stock" must be true of the same variant. Sold-out products always come last.
- Bags hold only product, variant and quantity. Prices and stock are read again every time.
- A guest's bag joins the account at login. The larger quantity wins, so sending it twice does no harm.
- The star rating filter returns when reviews move to the server.

## Multi-vendor order flow
1. The client sends variant IDs, quantities, address, coupon code and payment method. It never sends prices.
2. The server reloads prices, checks stock and calculates every total.
3. One MongoDB transaction reduces stock and creates the parent order and one sub-order per seller.
4. If any item is short on stock, the whole order fails and nothing changes.
5. Each seller moves only their own sub-order: Pending → Accepted → Processing → Shipped → Delivered.
6. The parent status is worked out from its sub-orders, for example "Partly shipped".
7. The delivery fee stays on the parent order. Today it is charged to the first seller's order.

## Seller orders and earnings
- The commission rate, commission and net amount are saved on each sub-order, so a later rate change never alters old sales.
- Commission is taken after the shop's own discount. Sitewide coupons do not lower what a seller earns.
- Delivery writes one Commission record. Its unique sub-order means a sale cannot be paid twice.
- Earnings unlock 7 days after delivery. A payout request takes everything unlocked, in one transaction.
- Rejecting an order returns its stock. If it was paid online, it is marked "Refund due" for Phase 10.
- Online orders cannot be accepted until they are paid.
- Months in reports follow Nepal time.

## Admin dashboard
- Settings are one record: announcement, support email, delivery fees and the commission rate. The commission rate is never sent to shoppers.
- A shop can have its own commission rate. Phase 9 must pass the settings' rate to `splitBySeller` when it creates an order.
- Admins cancel one shop's part at a time, with a reason, until it ships. After that it is a return.
- A cancelled or rejected part that was paid online becomes a refund due. The last part to stop also returns the delivery fee.
- Refunds and payouts record money an admin has already sent. They never send money themselves.
- Rejecting a payout gives the balance back to the seller, in one transaction.
- Signed-in people write messages under their account's name and email. Visitors use `/contact` and get the answer by email.
- Banner links can only open pages of this website.

## Payments
- **Cash on Delivery:** marked paid when the sub-order is delivered.
- **eSewa and Khalti:** the server starts the payment, then checks the result with the provider before marking it paid.
- The browser's return from the payment page is never treated as proof.
- Unpaid orders hold stock for 30 minutes. A job rechecks the provider, then releases the stock.
- If a payment arrives after release, it is flagged for an admin refund.
- Repeated callbacks are safe because of the unique keys on Payment.

## API plan (`/api/v1`)
- **Auth:** `POST /auth/register, /login, /refresh, /logout, /forgot-password, /reset-password`; `GET /auth/me`
- **Catalog:** `GET /products, /products/:slug, /products/:slug/related, /products/filters, /categories, /shops, /home`
- **Customer:** `/cart`, `/wishlist`, `/addresses`, `/reviews`, `/notifications`, `/returns`, `/complaints`
- **Checkout:** `POST /checkout/quote`, `POST /orders`, `GET /orders`, `GET /orders/:number`, `POST /orders/track`
- **Payments:** `POST /payments/:orderId/start`, `GET /payments/esewa/return`, `GET /payments/khalti/return`
- **Seller:** `POST /seller/apply`; `/seller/profile, /products, /uploads, /orders, /analytics, /earnings, /payouts`
- **Admin:** `/admin/stats, /users, /sellers, /products, /categories, /orders, /refunds, /payouts, /complaints, /settings, /banners`
- **Site:** `GET /site`, `POST /newsletter`, `POST /contact`
- Lists return `{ data, page, totalPages, total }`. Errors return `{ error: { code, message, fields } }`.

## Security
- bcrypt (the `bcryptjs` package), a 15-minute access token and a rotating refresh token, both in httpOnly secure cookies.
- Origin checks on every change request, rate limits on login and tracking, Helmet, strict CORS.
- Every seller query filters by the logged-in seller's ID, so guessing another ID returns nothing.
- Suspending an account ends its sessions immediately. Admin actions are recorded in AuditLog.

- A refresh token that is used twice ends the session, because it may have been stolen.
- Reset links last 30 minutes, work once, and log out every browser.

## Testing
- Vitest and Supertest against temporary databases on MongoDB Atlas, which supports the transactions we need.
- **Must be covered:** order splitting, two buyers for the last item, coupon shares, commission, duplicate payments, cross-seller access.
- A Postman collection grows with each phase.

## Phases
- Follow your 12 phases in order, each run and tested before the next starts.
- One change: a basic cart API moves into Phase 6, because "add to cart" needs it. Checkout stays in Phase 9.
- **You will need:** MongoDB Atlas (Phase 3), an email provider (Phase 4), Cloudinary and real product photos (Phase 5).
- **Later:** eSewa and Khalti test credentials (Phase 10), Render (Phase 12).
- **Known risk:** free Render servers sleep when idle, so first loads are slow and timed jobs pause. Jobs will also run at startup.
