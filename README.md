# MY CLOTHING

A multi-vendor clothing marketplace frontend: React, JavaScript, Tailwind CSS v4, React Router DOM, React Icons.
Everything runs in the browser. Data lives in localStorage and starts from sample data.

## Run it
    npm install
    npm run dev
Needs Node.js 20.19+ or 22.12+. Open the address shown in the terminal.

## Demo accounts
| Role | Email | Password |
| --- | --- | --- |
| Customer | customer@myclothing.test | customer123 |
| Seller (approved) | seller@myclothing.test | seller123 |
| Seller (approved, second shop) | seller2@myclothing.test | seller123 |
| Seller (pending approval) | pending@myclothing.test | seller123 |
| Admin | admin@myclothing.test | admin123 |

Admin > Website settings > Restore demo data resets everything.

## Try these flows
1. Customer: add to cart, apply WELCOME10, check out with eSewa, enter any made-up reference.
2. Become a seller (4 steps), log in as admin, approve it under Seller applications, log in as the new seller and add a product.
3. As seller@myclothing.test accept and ship an order, then as the customer see the tracking update.

## Folders
    src/data/seed.js        sample sellers, products, orders
    src/store/actions.js    every data change (these become Express endpoints later)
    src/store/store.jsx     localStorage database, toasts, confirm dialogs
    src/pages/              customer pages; seller/ and admin/ hold the two dashboards
    src/components/         shared UI

## Before a real launch
- Passwords are only lightly scrambled (src/lib/utils.js). A backend must hash them properly.
- Payments (eSewa, Khalti, mobile banking, QR) are screens only. No gateway is connected.
- Seller rules (own products and orders only) are enforced in actions.js for this demo, but must be enforced on the server.
- Uploaded files are not stored; images are shrunk into localStorage.
