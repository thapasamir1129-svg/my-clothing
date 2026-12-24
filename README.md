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
- [ ] Phase 9: checkout and multi-vendor orders

Accounts, shops, products, bags, wishlists, addresses, messages, settings, banners, and the seller and admin dashboards are on the server.
The dashboards show sample orders until Phase 9. Checkout, customer orders, returns, reviews, coupons and notifications still use a
temporary demo database in the browser (`client/src/store`), so demo orders do not change the real stock.
Each phase moves part of it to the API. Payments are screens only, so do not enter real details.

## Run it
Needs Node.js 22.12 or newer. Use two terminals.

**Server**

1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas), add a database user, and allow your IP address.
2. Copy `server/.env.example` to `server/.env` and fill in `MONGODB_URI` and `JWT_SECRET`.
3. Run:

        cd server
        npm install
        npm run seed    # once, creates the demo accounts and catalogue
        npm run dev

Check it at http://localhost:5000/api/v1/health.
If the server fails with `querySrv ECONNREFUSED`, set `DNS_SERVERS` in `.env`.
Product photos need a free [Cloudinary](https://cloudinary.com) account: fill in `CLOUDINARY_URL`. Without it, products show a drawing.
The database tests use the same cluster, but only in temporary `test-...` databases that they delete.

**Website**

    cd client
    npm install
    npm run dev

Then open http://localhost:5173. Run `npm test` in either folder.
A Postman collection is in `docs/postman`.

## Demo accounts
For development only. `npm run seed` refuses to create them in production, because the passwords are public.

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
    src/store/       temporary demo database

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
