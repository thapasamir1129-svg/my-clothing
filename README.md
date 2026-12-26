# My Clothing

A multi-vendor clothing marketplace for Nepal, being built with the MERN stack.
See [docs/architecture.md](docs/architecture.md) for the full design.

## Status
- [x] Phase 1: architecture
- [x] Phase 2: frontend setup
- [x] Phase 3: Express server and MongoDB
- [x] Phase 4: login and roles
- [x] Phase 5: shops, products and categories
- [x] Phase 6: customer shopping
- [x] Phase 7: seller dashboard
- [x] Phase 8: admin dashboard
- [x] Phase 9: checkout and multi-vendor orders
- [ ] Phase 10: online payments. Postponed: the code is built but switched off, and the shop takes only Cash on Delivery
- [x] Phase 11: testing, security and speed
- [ ] Phase 12: documentation is ready; going online waits for the owner. See [docs/deployment.md](docs/deployment.md)

All shop data now comes from the server, including checkout, guest orders, tracking, returns, coupons, reviews, questions and
notifications. Placing an order lowers the real stock. The browser keeps only a guest's bag, until they log in, and the IDs of viewed and compared products.
Cash on Delivery always works. The other methods are postponed and switched off. With `QR_ENABLED=true`, "Pay to seller's QR" appears when a shop in the bag has added its QR under Payment QR in the seller dashboard: the buyer pays the shop directly, and the shop confirms the payment.
eSewa appears at the checkout once its keys are in `server/.env`. Khalti also needs `KHALTI_ENABLED=true`. Refunds and payouts record money an admin has already sent; the website never moves money.

## Run it
Needs Node.js 22.12 or newer. Use two terminals.

**Server**

1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas), add a database user, and allow your IP address.
2. Copy `server/.env.example` to `server/.env` and fill in `MONGODB_URI` and `JWT_SECRET`.
3. Run:

        cd server
        npm install
        npm run seed    # creates the demo accounts, catalogue, orders, coupons and reviews; keeps what is already there
        npm run dev

Check it at http://localhost:5000/api/v1/health.
If the server fails with `querySrv ECONNREFUSED`, set `DNS_SERVERS` in `.env`.
Product photos need a free [Cloudinary](https://cloudinary.com) account: fill in `CLOUDINARY_URL`. Without it, products show a drawing.
**Online payment (optional).** Fill in `ESEWA_PRODUCT_CODE` and `ESEWA_SECRET`, or `KHALTI_ENABLED=true` and `KHALTI_SECRET_KEY`, in `server/.env` and restart the server.
Khalti test keys come from a merchant account on https://develop-admin.khalti.com. Keep `PAYMENTS_LIVE=false` until you have real merchant keys.

The server tests never use your `.env` or Atlas. They start a temporary MongoDB on your computer; the first run downloads it (about 75 MB).

**Website**

    cd client
    npm install
    npm run dev

Then open http://localhost:5173. Run `npm test` in either folder.
A Postman collection is in `docs/postman`.

**Browser checks:** they open the built website in Chrome on a temporary local database, so they are safe to run beside your own site.

    cd e2e
    npm install        # client and server must be installed too
    npm test                      # everything, about 3 minutes
    npm test -- "cash on delivery"  # only checks with these words in their name

Run `npm run lint` in `client`, `server` or `e2e` to look for mistakes in the code.

## Demo or real shop
The website shows demo logins and demo notices until it is built with `VITE_SHOP_LIVE=true`.
`npm run create-admin` in `server` makes the first admin of a real shop. [docs/deployment.md](docs/deployment.md) explains both.

## Demo accounts
For development and a portfolio demo. The passwords are public, so in production these accounts are limited: see [docs/deployment.md](docs/deployment.md).

| Role | Email | Password |
| --- | --- | --- |
| Customer | customer@myclothing.test | customer123 |
| Seller | seller@myclothing.test | seller123 |
| Seller (pending) | pending@myclothing.test | seller123 |
| Admin | admin@myclothing.test | admin123 |

## Client folders
    src/app/         Redux store
    src/api/         Axios client for the server
    src/features/    Redux slices, one folder per feature
    src/layouts/     shop and dashboard frames
    src/components/  shared interface parts
    src/pages/       customer pages, plus seller/ and admin/
    src/lib/         form, money and date helpers
    src/store/       useStore(), which most pages use to read data and make changes

## Server folders
    src/config/       settings and database connection
    src/routes/       which address runs which controller
    src/controllers/  read the request, send the reply
    src/services/     business rules
    src/models/       MongoDB collections
    src/validators/   what each request may contain
    src/middleware/   login checks, security, validation and errors
    src/utils/        shared helpers
    tests/            automated tests
