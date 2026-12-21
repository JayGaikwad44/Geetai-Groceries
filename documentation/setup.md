> **Historical integration reference.** The current client demonstration has different authentication, payment, delivery, and notification workflows. The instructions below describe the earlier cloud implementation. Adding credentials alone will not activate it. For this version, use [Client demo](client-demo.md). Do not deploy this demo as a live store.

# Deployment and integrations

## Firebase

1. Create separate Firebase projects for staging and production. Create Firestore in Native mode, a Storage bucket and a web application. Enable email/password and Google in Authentication. Authorize the storefront domain and configure reset and verification email templates. Use the default Firebase Auth domain unless you also update the server Content Security Policy.
2. Copy the example into a new private local configuration if needed.

```powershell
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
```

3. Set STORE_MODE=firebase, PUBLIC_URL to the public HTTPS origin without a trailing slash, and FIREBASE_PROJECT_ID, FIREBASE_STORAGE_BUCKET (bucket name only), FIREBASE_API_KEY, FIREBASE_AUTH_DOMAIN and FIREBASE_APP_ID from the project. Client Firebase configuration is intentionally public. Admin SDK credentials, gateway keys and API tokens stay server side. Use an attached least-privilege service account with Firebase Auth user lookup, Firestore access and Storage object permissions. For local testing set GOOGLE_APPLICATION_CREDENTIALS to an absolute service-account JSON path outside the project. Never commit it.
4. Review these rules for a dedicated project. They deny all direct Firestore and Storage SDK access. Deploy with an authorized Firebase CLI session. The backend uses Admin SDK privileges, verifies [Firebase ID tokens](https://firebase.google.com/docs/auth/admin/verify-id-tokens), and checks admins/{uid} on each privileged request. Uploaded photos are intentionally public via tokenized download URLs.

```powershell
npx.cmd firebase-tools login
npx.cmd firebase-tools deploy --only "firestore:rules,firestore:indexes,storage" --project YOUR_PROJECT_ID
npm.cmd run seed
npm.cmd run build
npm.cmd start
```

The seed command only inserts missing IDs. In Firebase it creates starter categories, variants, inventory, disabled products and banners, and shop settings. It excludes demo accounts, orders, coupons, delivery zones and roles. Check every price, balance and setting before enabling products. Add serviceable PINs, delivery fees, a minimum, an ETA, and the pickup address if applicable. Review the announcement, policies and business details. No customer should be able to place a delivery order until a zone exists.

5. Create a dedicated account from the storefront, verify the email or use a verified Google identity, and grant the role in a private terminal against the correct project.

```powershell
npm.cmd run admin -- owner@example.com
```

Sign in at /admin/login. To revoke access, set enabled=false on that admin document. Make sure a standard account cannot open privileged data. Demo endpoints are absent in Firebase mode. In production set NODE_ENV=production at runtime. The server rejects demo mode with this flag.

## Razorpay

Use test mode in a staging Firebase store. Set RAZORPAY_KEY_ID to the test key ID, RAZORPAY_KEY_SECRET to its secret and RAZORPAY_WEBHOOK_SECRET to the independent secret configured on the webhook. Configure automatic capture. Subscribe the HTTPS endpoint /api/hooks/razorpay to payment.captured, payment.failed and order.paid. Restart the server. Online checkout is hidden in Firebase mode if any required key is missing.

Order creation reserves stock first. The backend opens a Razorpay order in integer paise, binds its ID to the store order and provides the public key ID to Checkout. It validates the [checkout signature](https://razorpay.com/docs/payments/payment-gateway/quick-integration/integration-steps) against its stored order ID, retrieves the payment and checks currency, amount, provider order and capture status. The [webhook signature](https://razorpay.com/docs/webhooks/validate-test/) uses the original request bytes. Repeated captured events with a stored payment ID do not repeat fulfillment.

Test success, failure, closing the checkout, delayed capture and webhook redelivery before using live keys. An abandoned online order expires after 30 minutes on the running worker. Late captures and paid cancellations require a refund. Initiate the actual refund in Razorpay, then use Record external refund with the reference. The store does not issue refunds itself.

## WhatsApp notifications

Use a WhatsApp Business account and Meta app with a sending phone number. Configure WA_PHONE_ID, WA_TOKEN (system-user token with messaging permissions), WA_APP_SECRET, WA_VERIFY_TOKEN (a private string shared with webhook setup), WA_VERSION (supported Graph API version including v), WA_TEMPLATE and WA_LANGUAGE matching the approved locale. Use [Meta's Cloud API documentation](https://developers.facebook.com/docs/whatsapp/cloud-api/) to configure a utility template with seven positional body variables. A suitable draft follows.

> Hello {{1}}, your Geetai Groceries order {{2}} is now {{3}}. The total is INR {{4}}. Payment method is {{5}}. Delivery estimate is {{6}}. Track privately at {{7}}. Thank you for shopping with us.

Register the public HTTPS callback /api/hooks/whatsapp using WA_VERIFY_TOKEN and subscribe the phone account to messages status events. The POST handler checks the app-secret signature. Restart and enable notifications in Settings. Test with a consenting test number. Status changes create independent log entries. The worker attempts delivery up to three times with backoff. Accepted, sent, delivered, read and failed are distinct. The application currently expects Indian ten-digit numbers and adds country code 91.

With missing credentials or local demo mode, the log says Mock and no automatic message is sent. The admin can open a pre-filled wa.me draft for opted-in orders. Opening a draft discloses the included details and private link to WhatsApp. Only use a real consenting recipient and manually press Send. Customer checkout never opens WhatsApp.

## Hosting

Build with dev dependencies in CI, then run a continuously running Node service from the project root with production dependencies and frontend/dist. Use Node 24.12+ and HTTPS with a trusted reverse proxy. Set PORT for the service and TRUST_PROXY_HOPS only to the actual number of trusted proxy hops. Do not expose a development server or the demo on the internet. Keep the backend online for scheduled notifications and payment expiry. Route all paths to Express, including SPA fallbacks, /sitemap.xml, /api and provider callbacks. Set secrets through the hosting provider. Set PUBLIC_URL to the customer-facing origin. Preserve Authorization and X-Tracking headers. Avoid logging request bodies, headers or private URLs.

Verify the production domain, CSP, login popup, Storage upload, webhook reachability, backups, restore process and client-approved content in staging. Check email and WhatsApp consent text and get the owner to approve tax, invoice details, privacy, shipping, cancellation and refund policies before launch. The invoice is an order receipt. No tax computation or GST filing is implemented.
