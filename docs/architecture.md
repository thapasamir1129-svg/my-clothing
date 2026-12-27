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
- **Payment:** order, the parts it pays for, provider, amount, status, unique key, unique receipt number per provider.
- **PaymentProof:** a buyer's claim of having paid a shop's QR: order, sub-order, seller, amount, unique transaction ID, status. **StoredImage:** shop QR codes and payment screenshots.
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
- The star rating filter uses the average kept on each product.

## Multi-vendor order flow
1. The client sends product and variant IDs, quantities, address, coupon code, payment method and the total the shopper saw. It never sends prices.
2. The server reloads prices, checks stock and calculates every total. If its total differs from the one the shopper saw, the order is refused.
3. One MongoDB transaction reduces stock and creates the parent order and one sub-order per seller.
4. If any item is short on stock, the whole order fails and nothing changes.
5. Each seller moves only their own sub-order: Pending → Accepted → Processing → Shipped → Delivered.
6. The parent status is worked out from its sub-orders, for example "Partly shipped".
7. The delivery fee stays on the parent order. It depends on the district, and is free above an amount set by the admin.
8. The checkout page makes one key for each order, so a double click or a repeated request cannot order twice.

## Guests, cancelling and returns
- Guests order through their own address, `/orders/guest`. They track an order with its number and the mobile number on it; name, email and address stay hidden.
- Customers can cancel one shop's part while it is Pending or Accepted. Its stock goes back.
- Delivered parts can be returned or exchanged within 7 days. The shop's money for that part stays locked until the request is settled.
- An admin approves or rejects each request; rejecting needs a reason. Completing a return needs the refund reference, and takes the money back from the shop's earnings.
- A completed return does not put the items back in stock. The seller does that after checking them.

## Coupons
- Sellers make coupons for their own shop. Admins make sitewide ones. Codes are unique across the marketplace.
- A shop coupon covers only that shop's items. A sitewide discount is shared between the shops by how much each one sold, down to the last paisa.
- A coupon can have a minimum amount, a number of uses and an end date. Checkout counts the use in the same transaction as the order.

## Reviews, questions and notifications
- Only customers with a delivered order of a product can review it, once. Admins can hide or delete reviews.
- Questions appear on the product page once the seller has answered them.
- Customers can ask to be told when a sold-out product is back.
- Notifications are saved in MongoDB for 180 days, and the website asks for new ones. Live updates with Socket.IO are not built yet.
- If a notification or email fails, the order or change it is about still stands.

## Seller orders and earnings
- The commission rate, commission and net amount are saved on each sub-order, so a later rate change never alters old sales.
- Commission is taken after the shop's own discount. Sitewide coupons do not lower what a seller earns.
- Delivery writes one Commission record. Its unique sub-order means a sale cannot be paid twice.
- Earnings unlock 7 days after delivery. A payout request takes everything unlocked, in one transaction.
- Rejecting an order returns its stock. If it was paid online, it is marked "Refund due".
- Online orders cannot be accepted until they are paid.
- Months in reports follow Nepal time.

## Admin dashboard
- Settings are one record: announcement, support email, delivery fees and the commission rate. The commission rate is never sent to shoppers.
- A shop can have its own commission rate. Otherwise checkout uses the rate in the settings.
- Admins cancel one shop's part at a time, with a reason, until it ships. After that it is a return.
- A cancelled or rejected part that was paid online becomes a refund due. The last part to stop also returns the delivery fee.
- Refunds and payouts record money an admin has already sent. They never send money themselves.
- Rejecting a payout gives the balance back to the seller, in one transaction.
- Signed-in people write messages under their account's name and email. Visitors use `/contact` and get the answer by email.
- Banner links can only open pages of this website.

## Payments
- **Cash on Delivery:** marked paid when the sub-order is delivered.
- **eSewa and Khalti:** offered only when their keys are set. Khalti also needs `KHALTI_ENABLED=true`. The server starts the payment, then asks the provider for the result before marking the order paid.
- Both send the browser back to the website's `/payment/:key` page. What the browser brings back is never treated as proof.
- Each try is a Payment record with its own random key. The provider's receipt number is unique, so one receipt cannot pay for two orders.
- A new try first checks the earlier ones. It is refused while an earlier one is still unclear.
- Unpaid orders hold stock for 30 minutes. Shops hear about an online order only once it is paid.
- A job runs at startup and every minute. It rechecks open payments, then cancels unpaid orders and gives back their stock and coupon use.
- If the provider is unclear or not answering, the stock is kept for up to a day.
- If a payment arrives after the order was cancelled, or for a part that was cancelled meanwhile, it becomes a refund due.
- An order paid twice, or a payment of the wrong amount, is listed for an admin to send back.
- An admin sends refunds by hand and records the reference. The providers' refund services are not used.

### Pay to seller's QR
- Offered only with `QR_ENABLED=true`. Switched off, saved QR codes are kept and orders already placed with one can still be finished.
- Each approved shop can add, change or remove one QR picture and account name. The shop comes from the login, so nobody can change another shop's QR.
- The money goes straight to the shop. The marketplace never holds it and cannot check it.
- Each shop is paid separately: its items after discounts, plus an equal share of the delivery fee. The amounts always add up to the order's total.
- In a mixed bag, shops without a QR are paid on delivery.
- The order is saved first, so the stock is held, and then the QR codes are shown. The buyer has 60 minutes to send a transaction ID and an optional screenshot.
- After that the part is "Payment pending verification" until that shop confirms or rejects it. No job, admin or provider can mark it paid. An admin can only cancel it.
- After a rejection the buyer has 60 more minutes to send another ID, up to 5 in total. The shop can still correct a wrong rejection.
- A transaction ID can be used once in the whole marketplace, also after a rejection. Spaces, dashes and capital letters make no difference.
- Pictures are kept in MongoDB, because Cloudinary links are public. Screenshots are sent only to the buyer, that shop and admins. Guests, and anyone tracking an order by phone number, never get them back.
- On delivery, the shop already has the money. Its commission record is therefore negative: it owes the commission and its share of the delivery fee, taken off the next payout.
- If a paid part is stopped or returned, the shop sends the money back and an admin records the reference.

## API plan (`/api/v1`)
- **Login page:** customers and sellers share `/login` and `/register` (`?type=seller`). `role` in `POST /auth/login` is only the choice made there: after a correct password, a mismatch gives 403 `WRONG_ACCOUNT_TYPE` and no session. Rights always come from the saved account. Admins may use either choice.
- **Auth:** `POST /auth/register, /login, /refresh, /logout, /forgot-password, /reset-password`; `GET /auth/me`
- **Catalog:** `GET /products, /products/:slug, /products/:slug/related, /products/filters, /categories, /shops, /home`
- **Customer:** `/cart`, `/wishlist`, `/addresses`, `/returns`, `/complaints`; `GET /notifications, /notifications/unread`, `PUT /notifications/read`
- **Reviews and questions:** `GET /products/:id/opinions, /products/:id/mine`; `POST /products/:id/reviews, /products/:id/questions`; `PUT /products/:id/waiting`
- **Checkout:** `POST /checkout/quote, /orders, /orders/guest, /orders/track`; `GET /orders, /orders/:number`
- **One shop's part of an order:** `PUT /orders/:number/parts/:id/cancelled`, `POST /orders/:number/parts/:id/return`
- **Payments:** `POST /payments/start, /payments/start/guest, /payments/:key/check`; `GET /admin/payments/attention`, `PUT /admin/payments/:id/refunded`
- **Seller's QR:** `PUT, DELETE /seller/qr`, `PUT /seller/orders/:number/payment`, `GET /shops/qr/:id`, `POST /orders/:number/parts/:id/proof, /orders/guest/proof`, `GET /proofs/:id/image`
- **Seller:** `POST /seller/apply`; `/seller/shop, /products, /uploads, /orders, /stats, /earnings, /payouts, /coupons, /reviews, /questions`
- **Admin:** `/admin/stats, /users, /sellers, /products, /categories, /orders, /refunds, /payouts, /returns, /coupons, /reviews, /complaints, /settings, /banners`
- **Site:** `GET /site`, `POST /newsletter`, `POST /contact`
- Lists return `{ data, page, totalPages, total }`. Errors return `{ error: { code, message, fields } }`.

## Security
- bcrypt (the `bcryptjs` package), a 15-minute access token and a rotating refresh token, both in httpOnly secure cookies.
- The website's headers are in `client/vercel.json`. Its content policy allows only our own scripts, Google Fonts, Cloudinary pictures and uploads, and eSewa's form. A new outside service must be added there.
- Origin checks on every change request, rate limits on login and tracking, Helmet, strict CORS.
- Every seller query filters by the logged-in seller's ID, so guessing another ID returns nothing.
- Suspending an account ends its sessions immediately. Admin actions are recorded in AuditLog.

- A refresh token that is used twice ends the session, because it may have been stolen.
- Reset links last 30 minutes, work once, and log out every browser.

## Testing
- Vitest and Supertest against a temporary MongoDB on this computer. It is a replica set, because orders use transactions.
- `e2e/` checks whole journeys in Chrome: login, Cash on Delivery orders, seller and admin work, and the postponed payment methods with a stand-in payment site.
- **Must be covered:** order splitting, two buyers for the last item, coupon shares, commission, duplicate payments, cross-seller access.
- A Postman collection grows with each phase.

## Phases
- Follow your 12 phases in order, each run and tested before the next starts.
- One change: a basic cart API moves into Phase 6, because "add to cart" needs it. Checkout stays in Phase 9.
- **You will need:** MongoDB Atlas (Phase 3), an email provider (Phase 4), Cloudinary and real product photos (Phase 5).
- **Later:** eSewa and Khalti test credentials (Phase 10), Render (Phase 12).
- **Known risk:** free Render servers sleep when idle, so first loads are slow and timed jobs pause. The website retries reading for about 90 seconds, and never retries a change such as an order. Jobs will also run at startup.
