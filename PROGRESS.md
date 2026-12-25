# Progress: updated on 25 December 2026

Phase 9 (checkout and multi-seller orders) is written but **not finished**. This branch, `phase-9-checkout`, is work in progress.
On 24 December, browser tabs crashed during automated checks. Low memory on this PC is the main suspect, but that is **not proven**.
On 25 December the full server suite passed, and four browsers ran on seller and plain pages without a crash.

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

Low memory fits these results: it stops plain pages too, and the earlier runs used up to nine browsers. It is not proven, because the exact crash was never reproduced and no crash code was recorded. The last run had both fewer browsers and more free memory, so it does not show which of the two helped.

Until this is settled, run at most 4 browsers at once and close heavy programs first.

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

### Next steps for the crash
1. Run all browser flows, at most 4 browsers at a time, with heavy programs closed.
2. If a tab still crashes, record its exit code, the clock time and the memory left. This separates a crash from another program ending it.
3. Note which programs start or run at that moment, and whether the times follow a pattern.
4. Repeat on another PC, or after a restart.
5. Use the site by hand for a few minutes in a normal browser window.

## Phase 9 status

### Written
- **Server:** price quotes, checkout in one transaction, guest orders, tracking, customer cancelling, returns, coupons, reviews, questions, notifications and back-in-stock alerts.
- **Website:** all of these use the server. The browser demo database is removed.
- Only Cash on Delivery is accepted. Online payment is Phase 10.

### Tested
- **Server:** the full suite passed on 25 December: 95 of 95 tests in 26 files, in 93 seconds with `--maxWorkers=5`. The slowest test took 11.8 seconds; the limit is 15.
- **Website:** 16 of 16 unit tests pass, and it builds. The main file is now over 500 kB, which gives a build warning.
- **Browser:** every flow has passed at least once in Phase 9 except `seller reports`, which crashed every time it ran. On 25 December its pages loaded without a crash, but the full flow (CSV download, payout request, phone layout) has not been run again.

### Still to do
1. Get one complete browser run with every flow passing, at most 4 browsers at once.
2. ~~Run the full server suite again.~~ Done on 25 December.
3. Run lint again. Its 3 errors were browser names missing from the lint settings (`setInterval`, `clearInterval`, `crypto`).
4. Update `README.md`, `docs/architecture.md` and the Postman collection. They still describe Phase 8.
5. Run `npm run seed` in `server` to add the sample coupons, reviews and question to the real database. This has not been done.
6. Delete `test-browser-1798193384612` on Atlas, left by the 25 December browser check (sample data only). The nine older leftovers were deleted on 25 December. Do not touch `my-clothing`.
7. Replace this work-in-progress commit with a finished one, then start Phase 10.
