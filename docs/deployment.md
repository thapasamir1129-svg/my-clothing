# Going online

The demo server is online on Render. The website is next. The website goes on Vercel, the server on Render and the data stays on MongoDB Atlas.
Visitors only see the Vercel address: it passes `/api` on to Render, so login cookies work in every browser.

## What the owner needs first
- Accounts on [Vercel](https://vercel.com) and [Render](https://render.com). Check their current prices and rules for commercial use.
- An email service with an SMTP address. In production the server does not start without it, because password resets need it.
- A Cloudinary account for product photos.
- For a real shop: real texts for the privacy policy and terms, a real support email, and any registration the business needs.

## Portfolio demo or real shop
**The demo goes first** (decided 26 December). In production the shared demo accounts are always limited, without any setting:
- The demo admin can look at everything and change nothing. Visitors' names, emails, phones, addresses and bank details are hidden from it.
- The demo seller can look at its whole shop and change nothing either. It does not see visitors' details in orders.
- Nobody can change a demo account's name or password.
- An admin made with `npm run create-admin` is not limited. Use that one to look after the site.

**Still open to everybody:** the demo customer's orders and addresses are shared. The checkout and login pages tell visitors not to enter real details.

## 1. Database
1. Make a **new, empty database**: `my-clothing-demo` for the demo or `my-clothing-live` for a real shop. Do not use `my-clothing`, which is for development.
2. Give it its own database user, with only `readWrite` on that database. The demo's user is also named `my-clothing-demo`.
3. Under Network Access, allow Render's outgoing addresses (Render shows them under Connect).

## 2. Server on Render
1. New > Blueprint, and choose this repository. Render reads `render.yaml` and asks for the secret values.
2. `CLIENT_ORIGINS` is the website's address, such as `https://my-shop.vercel.app`, without a slash at the end. The first one is also used in emails.
3. Start with `TRUST_PROXY` at `1` and correct it in step 5.
4. Open `https://YOUR-SERVER.onrender.com/api/v1/health`. It must say `"database":"connected"`.

A free Render server sleeps when nobody uses it. The next visitor then sees "The server is waking up", and the page tries again for up to about 90 seconds.

## 3. Website on Vercel
1. In `client/vercel.json`, add this as the **first** rewrite, with the server's real address:

        { "source": "/api/:path*", "destination": "https://YOUR-SERVER.onrender.com/api/:path*" }

2. New project, choose this repository, and set the root directory to `client`.
3. For a real shop, add the environment variable `VITE_SHOP_LIVE` = `true`. It removes the demo login buttons and demo notices. Leave it out for a portfolio demo, so visitors are told not to enter real details.

## 4. First admin
Run this once on your own computer, in `server`, in PowerShell. Every value goes only into that window. `NODE_ENV` and the database address here win over `.env`.

    $env:NODE_ENV = "production"
    $env:MONGODB_URI = Read-Host "Live database address"
    $env:SMTP_URL = Read-Host "SMTP address"
    $env:ADMIN_EMAIL = Read-Host "Email"
    $env:ADMIN_NAME = Read-Host "Name"
    $env:ADMIN_PHONE = Read-Host "Mobile number"
    $env:ADMIN_PASSWORD = Read-Host "Password, at least 12 characters"
    npm run create-admin

Close the window afterwards. Then log in on the website and add the categories, delivery fees and support email.

**Portfolio demo only:** add the sample shops, products and orders in the same window, before closing it.

    $env:DEMO_SITE = "true"
    npm run seed

Without `DEMO_SITE`, `npm run seed` refuses to run in production, so a real shop never gets accounts with public passwords.

## 5. Check before telling anyone
- **Request limits:** `TRUST_PROXY` must be the number of proxies in front of the server. Send `curl -sD - -o NUL https://YOUR-SITE/api/v1/site` and look at the `RateLimit` header.
  - Two different networks, such as home and mobile data, must each have their own count. If they share one, raise the number.
  - Adding `-H "X-Forwarded-For: 1.2.3.4"` must not start a new count. If it does, lower the number.
- Register, reset a password and read the email. Upload a product photo.
- Place one Cash on Delivery order as a guest, deliver it as the seller, and look at it as the admin.
- Open the site on a phone.

**Known gap:** the Render address can also be called directly, where the number of proxies is different, so someone could get around the request limits. Close it with a secret header that Vercel adds and the server checks ([Vercel's guide](https://vercel.com/docs/routing/rewrites)). This is not built yet.

## Updating and going back
Automatic deploys are off on Render: press Manual Deploy after the tests pass. Put the server online first, then the website.
If something breaks, both Render and Vercel can return to an earlier deploy. Turn on Atlas backups before real orders arrive; free clusters have none, so export the database regularly there.
