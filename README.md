# My Clothing

A multi-vendor clothing marketplace for Nepal, being built with the MERN stack.
See [docs/architecture.md](docs/architecture.md) for the full design.

## Status
- [x] Phase 1: architecture
- [x] Phase 2: frontend setup
- [ ] Phase 3: Express server and MongoDB

The site still runs on a temporary demo database in the browser (`client/src/store`).
Each phase moves part of it to the API. Payments are screens only, so do not enter real details.

## Run it
Needs Node.js 22.12 or newer.

    cd client
    npm install
    npm run dev

Then open http://localhost:5173. Run the tests with `npm test`.

## Demo accounts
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
