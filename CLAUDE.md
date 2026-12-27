# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

My Clothing is a multi-vendor clothing marketplace for Nepal (MERN). `client/`, `server/` and `e2e/` are separate npm packages, both ES modules; there is no root `package.json`. Work proceeds in numbered phases, one branch each (`phase-10-payments`).

- `PROGRESS.md`: current state, open problems and next steps. Read it first when continuing phase work.
- `docs/architecture.md`: the approved design and business rules. It includes plans that are not built yet (Socket.IO, `sockets/`).
- `README.md`, `docs/architecture.md` and the Postman collection in `docs/postman` describe the code as of Phase 10. Update them at the end of each phase.

## Commands

Needs Node 22.12 or newer. Run these inside `server/` or `client/`.

| | server | client |
| --- | --- | --- |
| Develop | `npm run dev` (port 5000) | `npm run dev` (port 5173, proxies `/api` to 5000) |
| All tests | `npm test` | `npm test` |
| One file | `npx vitest run tests/pricing.test.js` | `npx vitest run src/lib/useForm.test.js` |
| One test | add `-t "part of the name"` | same |
| Other | `npm run seed` | `npm run build` |

- `npm run lint` works in `client/`, `server/` and `e2e/`. Three warnings about effect dependencies in the client are deliberate.
- `e2e/`: browser checks with the installed Chrome (`npm test`, or `npm test -- "name"`). It builds the site and starts its own database and servers on ports 5100, 4319 and 4400. Flows are in `e2e/flows`; they run 4 at a time, so each flow must use its own data. Do not run them at the same time as the server tests: the computer gets too slow and tests time out.
- `server/.env` is required (copy `.env.example`): at least `MONGODB_URI` and `JWT_SECRET`. If startup fails with `querySrv ECONNREFUSED`, set `DNS_SERVERS`.
- `npm run seed` writes demo accounts and catalogue to the real database in `.env`, leaves existing records alone, and refuses to run in production. Demo logins are in the README.
- Server tests start a temporary MongoDB on this computer (`tests/local-db.js`) and never read `.env`. Each file uses its own `test-...` database in it. `TEST_MONGODB_URI` points them at another server.

## Server

Request path: route → `validate()` → auth/role/shop middleware → controller → service → Mongoose model. Business rules belong in services; controllers are mostly one-liners.

- **App setup:** `createApp()` in `app.js` takes its config as arguments and never reads the environment, so tests can build it directly. Services receive `sendEmail`, `jwtSecret`, `cloudinary` and so on from `req.app.get('config')`, passed in by the controller.
- **Validation:** controllers read `req.valid.body/query/params` (Zod output), not `req.body`.
- **Errors:** throw `ApiError(status, CODE, message, fields)`. Its message is shown to users. Express 5 forwards async errors, so controllers need no try/catch. The client depends on some codes, notably `NOT_SIGNED_IN`, which triggers a token refresh.
- **Responses:** `{ data }`; lists `{ data, page, totalPages, total }`; errors `{ error: { code, message, fields } }`.
- **Query operators:** `sanitizeFilter` is on globally, so operators in Mongoose filters must be wrapped: `{ stock: mongoose.trusted({ $gt: 0 }) }`.
- **Seller isolation:** every seller query is limited to `req.shop._id`. Routes after `requireShop('approved')` in `seller.routes.js` need an approved shop.

### Orders and money

- All money is whole **paisa** on the server and in the API. `priceOrder` in `pricing.service.js` is the only place order totals are calculated.
- One checkout makes an `Order` (totals, address copy, delivery fee) and one `SubOrder` per seller (items, status, commission). Sellers move only their own sub-order, and the parent status is derived from the parts by `overallStatus`. Allowed status changes are in `config/orders.js`.
- `placeOrder` does stock, coupon, order and bag changes in one transaction. `checkoutKey` makes repeated requests safe, and `expectedTotal` rejects the order if prices changed. Stock changes also raise the product's `__v`, so a product form being saved at the same time notices.
- The commission rate and amounts are saved on the sub-order, so later rate changes do not affect old sales. Shop coupons reduce what the seller earns; sitewide coupons are paid by the platform.
- Notifications and emails go through `quietly`/`tell*` in `notification.service.js`, so their failure never undoes the main action. Order emails use `sendLater` (`email.service.js`), so no request waits for the email server. Log email errors only with `logEmailError`, because their messages can contain addresses.
- eSewa and Khalti (`payment-providers.js`) are on only when their keys are in `.env` (Khalti also needs `KHALTI_ENABLED=true`); they reach services as `config.providers`. Orders are marked paid only by `settle` in `payment.service.js`, after asking the provider. `jobs/payments.js` rechecks payments and cancels unpaid orders. Refunds and payouts only record money an admin has already sent.
- Online payments are postponed: only Cash on Delivery is offered. Leave `QR_ENABLED` and `KHALTI_ENABLED` off unless asked.
- Method `qr` (`qr.service.js`, on only with `QR_ENABLED=true`): the buyer pays each shop's own QR, so payment status lives on `SubOrder.qr`, not on the order. Only `decideProof`, called by that shop, may set it to confirmed. In such orders, sub-orders without `qr` are cash on delivery. `Commission.net` is negative for QR sales because the shop already has the money.
- QR codes and payment screenshots are in `StoredImage`, never on Cloudinary. The public QR address must only serve `kind: 'qr'`.
- Dates in reports use Nepal time (`Asia/Kathmandu`).

## Client

React 19, Tailwind 4, Redux Toolkit, React Router 7. The seller and admin areas are lazy-loaded.

- **API calls:** use `api` from `api/client.js`. It returns the response body directly (not the Axios response), turns failures into errors with `status`, `code` and `fields`, and renews expired logins once, sharing one refresh between requests. `api.get` also waits up to 90 seconds for a sleeping server (`api/waking.js`); other methods are sent once.
- **`useStore()`** (`store/store.jsx`) is a context on top of Redux that most pages use: signed-in user, catalogue, bag, `toast`, `confirm`, and `attempt(request, successMessage, form)`, which runs a change and puts server field errors into the form.
- **Reading data:** `useApi(path, params)` for one-off reads and `usePaged` for lists. Redux holds only auth, catalogue, shopping and UI state.
- **Unit conversion:** server data is converted to rupees and readable labels at the edge by `toProduct`/`toSite` (`catalogSlice.js`) and `toOrder`/`toAdminOrder`/`toBuyerOrder` (`orders.js`). Components work in rupees. Checkout totals always come from the server through `useQuote`; its `exactTotal` keeps the original paisa.
- **Forms:** `lib/useForm.js` wraps React Hook Form with named rules from `lib/utils.js`.
- **Bags:** guests keep product, variant and quantity in the browser (`browserBag.js`); `shoppingSlice` merges them into the account at login. Customers' bags are on the server.
- Customer and seller login and registration are one page, `Auth.jsx` (`?type=seller`). `landingPath` decides where each account goes. The chosen type never gives rights: `requireRole` on the server does.
- Login cookies are httpOnly and rely on the API sharing the site's address. `client/vercel.json` does not yet forward `/api` to a hosted server.
