# Progress: updated on 27 December 2026

Phases 1 to 9 are **finished**. **Online payments (Phase 10) are postponed**: the shop takes only Cash on Delivery.
**Start here next time:** "Demo deployment" below, step 6 (Vercel).

## Remaining work, in order
- [x] 1. Postpone online payments and check a full Cash on Delivery order
- [x] 2. Testing (Phase 11): browser checks in the repository, tests on a local database, lint settings
- [x] 3. Security (Phase 11): package check, secrets in the Git history, access rules and limits
- [x] 4. Speed (Phase 11): split the large website file, slow pages and database queries
- [x] 5. Documentation and deployment preparation (Phase 12). Going live needs the owner's approval
- [ ] 6. Put the portfolio demo online: see "Demo deployment" below. For a real shop later: Cloudinary, real product photos, privacy and terms texts
- [ ] 7. Optional: live notifications, PAN document upload, the Chrome crash if it returns
- [x] Contact page: built from the general guide `contacts.md`, which the owner chose because `CONTACT_LAYOUT.md` was not found. Results: 144 of 144 server tests, 18 of 18 website tests, 42 of 42 browser checks

## Demo deployment: at step 6 (27 December)
The server is online at https://my-clothing-api-yeuv.onrender.com. The website is not yet. The guide is `docs/deployment.md`. Go one step at a time and wait for the owner after each step.

**Accounts ready (the owner's word, not tested yet)**
- Render (server), Brevo (email, sender confirmed), Vercel (website) and MongoDB Atlas (database).
- Vercel: use the account signed in with GitHub `thapasamir1129-svg`, through its own dashboard. The Vercel account connected to Claude is a different one, so do not deploy there.
- Cloudinary is skipped for now, so `CLOUDINARY_URL` stays empty.

**Done**
- [x] Pull requests #1 and #2 are merged. `main` has the limits for the demo accounts.
- [x] 1. Services chosen.

**Left, in order**
- [x] 2a. The database user is `my-clothing-demo`, the same name as the database. It has only `readWrite` on `my-clothing-demo` (confirmed by the test in 2b).
- [x] 2b. The connection to `my-clothing-demo` works from the owner's computer, and the database was empty. The address is kept in `server/.env.demo`, which Git ignores.
- [x] 2c. The sample data is in `my-clothing-demo`, added with the owner's approval: 6 accounts, 3 shops, 24 products and 14 orders.
- [x] 2d. Three problems fixed before going live, on the branch `fix-before-live`. See "Fixed before going live" below.
- [x] 3. Render is live from `main`. Checked from outside: the database is connected, 24 products load, and the demo seller cannot change anything. Email is not checked yet.
- [ ] 4. Keep `PAYMENTS_LIVE=false`, `QR_ENABLED=false` and `KHALTI_ENABLED=false`: Cash on Delivery only. Do not set `VITE_SHOP_LIVE`.
- [x] 5. Render reaches Atlas. Render's outgoing addresses are shared with other customers in the region.
- [ ] 6. **Next step: Vercel.** The owner merges the pull request from `connect-website`, which puts the server's address in `client/vercel.json`. Then a new Vercel project with the root directory `client`. `CLIENT_ORIGINS` on Render is `https://my-clothing-demo.vercel.app`, so correct it if Vercel gives another address.
- [ ] 7. Create the owner's own admin with `npm run create-admin`.
- [ ] 8. Test on the live link: login, search, checkout, the seller page, email, and `TRUST_PROXY`.

**Good to know**
- Render's free plan blocks email ports 25, 465 and 587. Use Brevo's port 2525 in `SMTP_URL`, and test it after deploying.
- Render's free server sleeps after 15 minutes without visitors, and takes about a minute to wake.
- The full server tests were stopped partway on the merged `main`. Its code is the same as commit `749f923`, where all 150 server tests, 18 website tests and 43 browser checks passed.

## Fixed before going live (27 December)
- **Demo seller:** it can only look now, like the demo admin, and its pages say so. Normal sellers are not affected.
- **Slow email:** order emails are sent in the background and given up on after 8 seconds without an answer. Failures are logged as codes only. The checkout key survives a reload, so the same bag tried again finds the first order.
- **Sleeping server:** the website says "The server is waking up" and retries reading for up to about 90 seconds. Orders and other changes are sent once.
- **Not tried:** a real sleeping Render server and a real email service. The checks used a stopped local server and a silent stand-in for the email server.
- Results: 154 of 154 server tests (4 new), 23 of 23 website tests (5 new), 44 of 44 browser checks (1 new, 1 rewritten).

## Portfolio demo first: demo accounts limited (26 December)
The owner chose to put a portfolio demo online before a real shop. Nothing is online yet.
- In production the demo admin can only look, and visitors' personal details are hidden from it and from the demo seller. Demo accounts cannot change their name or password. `server/src/middleware/demo.js` has the rules.
- `DEMO_SITE=true` allows `npm run seed` in production. A real shop never sets it.
- **Next:** "Demo deployment" above.

## Phase 12: documentation and deployment preparation (26 December)
Nothing is online. The steps are in `docs/deployment.md`, and `render.yaml` holds the server's settings without any secrets.
- **Demo or real shop:** demo logins and notices stay until the website is built with `VITE_SHOP_LIVE=true`.
- **First admin:** `npm run create-admin` in `server`. It never changes an account that exists.
- **Production mode was tried on a local database:** it refuses to start without email and refuses demo accounts. Login cookies are secure.
- **Not tried:** Render, Vercel, a real email service and Cloudinary.
- **Known gap for a real shop:** the server's own address can be called directly, which can get around the request limits. The guide says how to close it.
- Results: 144 of 144 server tests (3 new), 18 of 18 website tests, 41 of 41 browser checks.

## Phase 11: speed (26 December)
- **Website:** the first file went from 532 kB to 448 kB (145 kB compressed). Only home, the shop and product pages come with it; the other pages load when opened.
- **If a page's file cannot be fetched**, "This page could not be opened" appears with a Try again button, instead of a blank page.
- **Database:** timed on a local copy with 5,000 products and 20,000 orders. Lists took 4 to 24 ms, the filters of the whole shop 101 ms, and the admin overview 203 ms. Extra indexes saved only a few milliseconds, so none were added. Atlas adds network time, which was not measured.
- **Fixed:** a customer who left right after ordering could lose the new address, because it was saved last.
- Results: 141 of 141 server tests, 18 of 18 website tests. Browser: 39 of 41 in the full run. One failure was the address problem above, the other a wrong check. Both passed after the fixes, run on their own.

## Phase 11: security (26 December)
- **Access:** `server/tests/access.test.js` reads every server address (over 100) from the routers and checks it as a guest, customer, seller, unapproved seller and admin. All were guarded correctly. A new address without a login check fails this test.
- **Secrets:** none in any commit of any branch. The real values in `server/.env` were compared too.
- **Packages:** no known problems in `client`, `server` or `e2e`. nodemailer, react-redux and react-router-dom got small updates.
- **Website headers:** `client/vercel.json` now limits what a page may load, and stops other sites from showing the shop in a frame. The browser checks run with the same headers and fail if something is blocked.
- **Left for hosting:** set `TRUST_PROXY` to the host's real number of proxies, or the request limits count everyone as one visitor.
- Results: 141 of 141 server tests (6 new), 18 of 18 website tests, 40 of 40 browser checks.

## Phase 11: testing (26 December)
- The server tests start their own MongoDB on this computer and never touch Atlas or `.env`.
- The browser checks moved from a temporary folder into `e2e/`: 40 checks, run with `npm test` there. They also record Chrome's code if a tab crashes.
- `npm run lint` works in `client`, `server` and `e2e`: 0 errors, and 3 deliberate warnings in the client.
- The new checks found a mistake: with `QR_ENABLED=true`, the seller's "Payment QR" page stayed hidden. Fixed.
- Results: 135 of 135 server tests, 18 of 18 website tests. Browser: 39 of 40 in the full run; the last one had lost an import, and passed on its own after the fix. No tab crash.

## Online payments: postponed on 26 December
All the code stays. Each method has its own switch in `server/.env`, and all are off: `QR_ENABLED`, `KHALTI_ENABLED`, and eSewa (off without its keys). `PAYMENTS_LIVE` stays `false`.
While off, customers see no trace of them and the server refuses them. Orders already placed with a QR can still be finished, and a saved QR stays saved.

**Left to do before switching any of them on**
- **Seller QR:** set `QR_ENABLED=true`, then make one small real payment.
- **Khalti:** a real test key, a network that reaches Khalti's test sites, one paid and one cancelled test payment.
- **eSewa:** the public test code and secret, a network that reaches its test sites, one paid and one cancelled test payment.
- The steps are under "Phase 10: eSewa and Khalti".

**Cash on Delivery, checked on 26 December** in Chrome on a temporary local database, with 135 of 135 server tests and 18 of 18 website tests:
a customer and a guest on a phone each added to the bag, saw only Cash on Delivery at the checkout and placed the order. The seller saw both orders and delivered one, which became paid. Stock went down, and the admin saw both.

On 26 December "Pay to seller's QR" was added. It is built and tested on a local database, and committed on this branch.
On 24 December, browser tabs crashed during automated checks. It happened again on 26 December, with a code that does not point to low memory. The cause is **not known**.
On 25 December the full server suite passed, and so did all 30 browser flows, four at a time, with no tab crash.
On 26 December the exact browser set that crashed ran beside plain pages without a crash, and all 109 server tests passed. This item stays **pending**.

## Shared login and registration page (added on 26 December)

- Customer and Seller are two choices on one page, each with Log in and Create account. The seller form is headed "Register as Seller" and still ends in admin approval.
- The server refuses a login when the choice does not match the account, and says so only after the right password. Admins may use either choice.
- Tested on the temporary local database: 133 of 133 server tests (2 new), 18 of 18 website tests (1 new), 8 new browser checks, and the 34 older browser flows. In the full run 2 of the 34 failed, and both passed when rerun: one script step expected a message only once, and one page timed out while the PC was overloaded.
- Committed on the branch `phase-10-payments`.

## Phase 10: Pay to seller's QR (added on 26 December)

### Done
- Sellers add, change or remove their QR and account name under **Payment QR**.
- After "Place order", the buyer sees each shop's QR with its exact amount, and sends a transaction ID and an optional screenshot. Shops without a QR are paid on delivery.
- "Payment pending verification" until that shop confirms or rejects. Nothing marks it paid automatically.
- Used transaction IDs are refused. Only the buyer, that shop and admins see the proof.
- The rules are in `docs/architecture.md`, under "Pay to seller's QR".

### Tested on 26 December
- 131 of 131 server tests (22 new) and 17 of 17 website tests (1 new), on the temporary local MongoDB.
- The whole QR flow in Chrome: add a QR, order from two shops, send an ID and screenshot, reject, refuse a used ID, confirm, guest payment, admin view, remove the QR. Khalti stayed off although a key was set.
- The 34 older browser flows: 33 passed in the first run and all 34 in the second. The one failure came from the script, which left the page before the new address was saved.

### Good to know
- No real money was sent, and no real eSewa, Khalti or bank QR was tried. Try one with a small amount before relying on it.
- A shop that sells only by QR owes its commission, but there is no way to collect it except from a later payout.
- Pictures are stored in the database, up to 1 MB each. Atlas's free plan has 512 MB in total.

## Phase 10: eSewa and Khalti (branch `phase-10-payments`)

### Done
- The code is in commit `747cd94`. No pull request is open yet.
- Paying at the checkout, paying again from My orders or Track an order, and the `/payment/:key` result page.
- A job that rechecks payments and cancels orders not paid within 30 minutes.
- Late, double and wrong payments appear on the admin's refunds page.
- A method is offered only when its keys are in `server/.env`. No keys are set yet, so the shop still shows only Cash on Delivery.

### Tested on 25 December
- 109 of 109 server tests and 16 of 16 website tests, on a temporary local MongoDB instead of Atlas.
- 34 of 34 browser flows, 4 of them new, with a stand-in payment site that follows the providers' documented formats.
- eSewa's signature matches the example eSewa publishes. Its live status service answers in the expected format.

### Tested on 26 December
- 109 of 109 server tests, on the temporary local MongoDB, in 3 parallel parts of about 33 seconds each.
- Atlas refused connections from this PC that day. The likely reason is that its current IP address is not in Atlas under Network Access.

### Still to do
1. **Khalti test key (pending, Khalti is switched off).** The value in `server/.env` is only 9 characters, so it is not a real key. Khalti's test sites did not answer from the home internet, but opened on a phone. Turn the phone's Wi-Fi off before sharing its connection, because it otherwise passes on the home internet.
   Sign up as a merchant on https://develop-admin.khalti.com and copy the `live_secret_key` (on that site it is a test key). Put it in `server/.env` as `KHALTI_SECRET_KEY`, add `KHALTI_ENABLED=true`, keep `PAYMENTS_LIVE=false`, and restart the server.
2. **A real Khalti test payment (pending).** Pay for a demo product with Khalti ID `9800000000`, MPIN `1111`, OTP `987654`. Check that the order becomes paid and the shop is told. Also cancel one payment and try again.
   The order is saved in the real `my-clothing` database and lowers that product's stock.
3. **eSewa test.** eSewa's documentation and test sites did not answer from this network, so try https://developer.esewa.com.np on another one, such as mobile data. Atlas may need that network's IP address too.
   Put the test product code and secret in `server/.env` as `ESEWA_PRODUCT_CODE` and `ESEWA_SECRET`, then pay once and cancel once.
   Sources disagree on the test status address. If payments are never confirmed, set `ESEWA_STATUS_URL`.
4. When both work, tick Phase 10 in `README.md` and open a pull request.

The providers send the browser back to the first address in `CLIENT_ORIGINS`, so the website must be running there.

The browser checks and the stand-in payment site are in `e2e/`.

## Browser tab crash

### What happens
During automated browser checks, tabs die with "Target crashed" or "Page crashed". Nobody has reported it in normal use, and that has not been tested.

### What was measured
All runs used Playwright on this PC, with Chrome 159.0.8154.113 unless noted.

| Check | Result |
| --- | --- |
| All 30 browser flows, opened together | 28 passed. `seller reports` crashed. `customer orders, cancels one shop...` failed because the script chose no size (script fixed since) |
| Those two flows alone | Both crashed, on `/login` and on `/account/orders` |
| Three flows in Edge | Two passed, including `customer orders...`. `seller reports` crashed |
| Idle pages, watched for 2 seconds each | No repeated requests and a small heap (4 to 22 MB) on 9 pages. The tab then crashed on the next page, `/seller/coupons` |
| 3 tabs in one browser, loading seller pages again and again | All three crashed at about visit 14 |
| The same loop with the **Phase 8** website (and the Phase 9 server) | All three crashed at visit 20 |
| 3 browsers with 9 tabs on a plain page, with no site, server or database, for 50 seconds | 969 loads, no crash |
| 8 separate browsers on the site, each different | **All crashed 35 to 38 seconds in** |

The 8 browsers were: guest FAQ, guest shop, seller, seller left open without reloading, and FAQ without JavaScript, CSS, fonts or API.

The PC had about 6 GB of 16 GB memory free. A search of the Windows event logs returned no records, which proves little.

### Checks on 25 December
Plain pages and site pages ran at the same moment, each in its own headless Chrome. "Memory left" is what remains of the Windows limit for RAM plus page file (about 21 GB on this PC). It can run out while RAM still looks free.

| Check | Result |
| --- | --- |
| 3 site (FAQ, shop) and 3 plain browsers, other programs open, no database | No crash in 20 seconds. Memory left fell from about 2.6 GB to 491 MB, and a safety stop ended the run |
| 2 site and 2 plain, no memory cap | No crash in 30 seconds. Lowest memory left: 735 MB |
| The same, Chrome capped at 30 MB above its use | One site tab timed out, the other three were fine |
| The same, Chrome capped at 150 MB below its use | All four timed out, plain and site alike. No "Target crashed" was reported |
| **2 seller and 2 plain, real server and sample data, Firefox and VS Code closed** | **No crash in 45 seconds.** Seller reports pages 34 loads, seller overview 35, plain 112 and 114. Lowest memory left: 2,957 MB |
| **All 30 browser flows, 4 at a time in one Chrome, real server and sample data** | **All passed, no tab crash,** in 97 seconds. Lowest memory left: 370 MB |

Low memory fits these results: it stops plain pages too, and the earlier runs used up to nine browsers. It is not proven, because the exact crash was never reproduced and no crash code was recorded. The run with 2 seller browsers had both fewer browsers and more free memory, so it does not show which of the two helped. The 30 flows passed with only 370 MB left, so low memory does not always cause a crash.

Running at most 4 flows at once works. Close heavy programs first.

### Checks on 26 December
The same 8 site browsers that all crashed on 24 December, the same website build, and 2 plain-page browsers ran at the same moment for 50 seconds. The server was the Phase 10 code, with a local MongoDB instead of Atlas.

| Check | Result |
| --- | --- |
| First run, while ASUS software was installing updates | Not a fair test: even plain pages loaded only 4 or 5 times. No crash |
| **Second run, on a quieter PC** | **No crash.** 744 site loads and 229 plain loads. Lowest memory left: 998 MB |

- The crash could not be reproduced in these two runs. It did happen later that day, see below.
- These site pages do not crash Chrome every time. Something on the PC on 24 December is more likely, but which thing is unknown.
- The PC's sleep at 23:46 came after the crashes (about 23:27 to 23:35), so it was not the cause. The event log for 22:50 to 23:50 shows no program installs.

**The crash happened once more on 26 December at 11:50, and this time its code was recorded.**
- Three tabs of one Chrome crashed within a second: status `crashed`, code `-1073741819` (0xC0000005, a memory access error inside Chrome). About 1,080 MB of memory was left.
- The shop's server was not running (the test script had failed to start it), so the server and database did not cause this one. The pages showed only the website's error state.
- This is not the code Chrome uses when it runs out of memory, so low memory looks less likely as the direct cause. What does cause it is **still not known**.
- Two full runs of the same flows right after it, with as little as 284 MB left, had no crash. Windows kept no record of it.
- **Pending:** if it returns, start Chrome with a crash dump folder, and compare with other programs that load into Chrome (such as ASUS or security software) switched off.

### What the 24 December checks suggested
- The Phase 9 website code did not introduce it: the Phase 8 website crashes too.
- A loop or memory leak in the pages is unlikely: idle pages were quiet, and the tab with JavaScript off also died.
- Eight separate browsers dying together, one of them just sitting open, points to something outside the pages. **This is a guess, not proven.**
- The plain-page run does not clear the site. It ran at another time, without the site's servers, so the trigger may simply not have happened then.

The check that would have recorded exit codes was stopped before it gave a result.

### How to reproduce it
The scripts are in a temporary folder that Windows may clear:
`C:\Users\ASUS\AppData\Local\Temp\claude\s\070216137704\scratchpad\browser`

1. Build the website: `cd C:\dev\my-clothing\client`, then `npm run build`.
2. Free ports 5000 and 4319. The scripts start their own server and a temporary Atlas database, using `server/.env`.
3. In the scripts folder, run `node bisect9.mjs ..` (8 browsers) or `node crash9.mjs ..` (3 tabs). Expect crashes within about a minute.
4. For the plain-page comparison, run `node plain.mjs`.

If the folder is gone: open the built site in several separate Playwright browsers, reload `/faq` or `/seller` about every 350 ms for 45 seconds, and log each page's `crash` event with the time.

Let the scripts finish. If they are cut off, they leave their temporary database behind.

### If it happens again
1. Record the exit code, the clock time and the memory left. This separates a crash from another program ending the tab.
2. Note which programs start or run at that moment.
3. Repeat on another PC, or after a restart.

## Phase 9 status

### Written
- **Server:** price quotes, checkout in one transaction, guest orders, tracking, customer cancelling, returns, coupons, reviews, questions, notifications and back-in-stock alerts.
- **Website:** all of these use the server. The browser demo database is removed.
- Only Cash on Delivery is accepted. Online payment is Phase 10.

### Tested
- **Server:** the full suite passed on 25 December: 95 of 95 tests in 26 files, in 93 seconds with `--maxWorkers=5`. The slowest test took 11.8 seconds; the limit is 15.
- **Website:** 16 of 16 unit tests pass, and it builds. The main file is now over 500 kB, which gives a build warning.
- **Browser:** all 30 flows pass in one complete run (25 December), including `seller reports` with its CSV download, payout request and phone layout.
- **Lint:** 0 errors. 6 warnings about unused names remain: 4 leave a field out on purpose, and 2 are leftovers in `tests/auth-helpers.js` and `tests/product-access.test.js`. The lint settings are not in the repo.
- **Postman:** all 90 requests match a real route and pass its validation. They were checked against the code, not sent to a running server.

### Documents
`README.md`, `docs/architecture.md` and the Postman collection describe Phase 9.

### Still to do
Nothing. Phase 10 is above.

`npm run seed` was run on the real database on 25 December. It added 2 coupons, 3 reviews, 1 question and 3 notifications, and updated the ratings of 3 products.

No temporary test databases are left on Atlas. Do not touch `my-clothing`.
