# Store operations

## Data flow

Express chooses a store at startup. Demo transactions are serialized and committed with a same-directory file rename. Run one server per demo directory. Firebase runs the same logic in a Firestore transaction with buffered writes. External messaging and payment calls happen outside transactions.

| Collections | Purpose |
| --- | --- |
| users, admins | Profiles, saved addresses and staff roles by authentication UID |
| carts, wishlists | Selected SKUs, quantities and product IDs |
| products, categories | Descriptions, subcategories, photos and publishing state |
| productVariants | SKU, variety, grams, price, MRP, image overrides and inventory reference |
| inventory, inventoryLogs | Gram or pack balances and signed adjustments |
| orders, requests | Snapshots, timeline, private tracking and duplicate prevention |
| payments | Gateway IDs, amount, payment state and refund reference |
| notifications | Local simulated WhatsApp history |
| banners, deliveryZones | Promotions, schedules and delivery conditions |
| reviews | Purchase reference, comments, stars and approval |
| contactEnquiries, wholesaleEnquiries | Inbound requests and internal notes |
| settings, auditLogs | Store profile and admin activity records |

## Demo lifecycle

Google and mobile sign-in create repeatable sample identities. A tab-scoped session token associates each request with the corresponding local user. Restarting the server expires these sessions. Select the same account to regain access. Never use real personal information or payment credentials in the demo.

The order handler rechecks authenticated ownership, the selected packs, stock, prices, zone, payment method and expected amount. A successful commit stores snapshot prices, updates all stock balances and removes only purchased cart lines. Buy Now leaves the cart untouched. A retry with the same key returns the original order. Cancellation or rejection restores stock once. A simulated failed payment never commits an order.

The server computes the expected delivery date in India time and stores the calendar date. The admin may update it before delivery. Delivered orders carry the actual completion timestamp. COD remains pending after delivery until staff confirm collection. Paid cancellations enter Refund Pending. Use Simulate refund in order details to complete the demonstration. Revenue counts paid orders by placement date in India. Product and category reports use selling prices without delivery or COD charges.

The client demo does not mount the old gateway or messaging routes. The public front end has no coupon or guest checkout. Direct tracking and invoice requests require sign-in. Older records are retained for administrative access.

## Operational limits

- This demo uses small collection snapshots and polling. Before expanding, scope and paginate reads, provide durable identity and shared rate limits, and review cloud operation costs.
- Customer-facing content includes English and Marathi. Admin screens and new checkout screens primarily use English.
- The demo geocoder is optional. See [the walkthrough](client-demo.md). No external location service is configured by default.
- Tests run in isolated temporary stores. Client stock, test accounts and backup files should remain outside release ZIPs.
