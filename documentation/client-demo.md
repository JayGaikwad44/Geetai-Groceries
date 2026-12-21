# Geetai Groceries client demo

The storefront, back office, simulated payments, stock and order tracking all use one local Express server. No cloud credentials are needed. Use only fictional customer details. This build is for client demonstrations. There is no real Gmail sign-in, SMS, gateway payment or WhatsApp delivery.

## Windows PowerShell

Run in the geetai-groceries project folder. Node 24.12 or newer is recommended.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run preview
```

Open [the store](http://127.0.0.1:4173/) and [the admin dashboard](http://127.0.0.1:4173/admin/login) in separate tabs. Choose **Open demo admin**. Stop the server with Ctrl+C in the terminal you used to start it. If the preview is already running, just open the links.

The preview uses backend/data/preview/store.json. The optional development command `npm.cmd run dev` runs Vite on 5173 and the API on 4000 using backend/data/store.json. Do not run two servers against the same file. On first upgrade the previous database is copied to store.json.v1-backup. Existing order amounts are preserved. Legacy orders that had no exact delivery date receive an estimate based on their original placement date. Sessions survive refreshes. After a server restart, select the same demo identity to recover its data.

## Suggested walkthrough

1. Browse without signing in. Search for Cashews or काजू, select W240 and 500 g, then add to cart. Choose a demo Google profile or use any fictional Indian mobile number beginning with 6–9 and OTP **123456**. No Gmail password or SMS is involved.
2. Add California Almonds, 250 g. Open the cart. The two items have a combined MRP of ₹1,051, discount of ₹161, and selling total of ₹890. Default delivery is ₹59, bringing the UPI or card total to ₹949. The COD total is ₹959. Pricing and delivery settings are editable.
3. Choose Place Order to review the address. Use the Sangli demo location or enter a PIN manually. Check the house, building and landmark before confirming. Saved addresses can be selected, edited, deleted and marked as default.
4. Review the products and exact date. Switch between UPI, the read-only fictional card and COD. Try Simulate failure and retry. No real payment can be made. Buy Now purchases only the chosen pack, independently of existing cart lines.
5. Confirm a COD order and download its invoice. Open My Orders and select Track Order. In the other tab open the order row, confirm it, change the delivery date and advance the timeline. Confirm COD Payment Collection after marking the order delivered. Check the simulated WhatsApp history.
6. Customers can cancel before shipment. Rejection and cancellation require reasons. Both release stock. Paid cancellations enter Refund Pending and staff can simulate a refund.
7. In Admin → Delivery, edit fees, minimums, serviceability, durations and COD by zone. Exact PINs take precedence over prefixes such as 411*. The wildcard * covers remaining valid PINs. Disable the wildcard to serve only explicit zones. A disabled specific zone blocks its PINs even when the wildcard is active.
8. Admin → Settings → Reset Demo Data requires confirmation. This restores the sample catalogue, balances and sample orders and removes current customer data and edits from the active store. Backup files and previously uploaded files are not erased.

## Default delivery examples

| Location | PIN | Days |
|---|---|---|
| Sangli | 416416 | 1 |
| Miraj | 416410 | 1 |
| Kolhapur | 416001 | 2 |
| Pune | 411001 | 3 |
| Mumbai | 400001 | 4 |
| Bengaluru | 560001 | 5 |
| Other serviceable PINs | 380001 | 5 |

Dates use the Asia/Kolkata calendar. The order snapshot and admin updates determine the displayed date. Tracking polls approximately every 2.5 seconds and the dashboard refreshes every 3 seconds.

## Verification

Run `npm.cmd test`, `npm.cmd run build` and `npm.cmd run test:ui`. Run `node tests/account.js` for address, delivery and reset checks. Browser tests use installed Chrome by default, or set `$env:BROWSER='msedge'` to use Edge. Both test suites use isolated temporary stores. QA images and sample PDFs go in test-results.

## Development notes

Shared pricing, PIN matching and date helpers live in shared.js. backend/simulation.js generates unique demo payment IDs and local message previews. backend/migrate.js upgrades existing demo stores once. The older Firebase, payment and messaging integration code is retained for later engineering work. The current checkout explicitly requires demo mode and does not mount live payment or messaging routes. The previous deployment instructions are historical and must be reviewed before any future live use.

The location button requests browser permission. Without a configured geocoder it offers manual entry and an explicitly simulated Sangli address. For optional reverse geocoding, configure VITE_GEOCODER_URL in the frontend Vite environment with a same-origin URL accepting lat and lon query parameters and returning JSON with house, building, street, area, landmark, city, state and pin fields. The customer confirms the result before saving.

The supplied logo is retained as a clipped SVG and representative photography is stored locally. See [photography notes](documentation/photography.md). Replace test details, demo imagery, business information and policies with verified content before any future public deployment.