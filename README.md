# Geetai Groceries

[Open the demo guide](documentation/client-demo.md) for installation, example PINs, checkout totals, configuration and testing.

This revision runs as a local client demonstration. Customer sign-in is required for carts, wishlists, checkout and order history. Use a sample Google account or a fictional Indian mobile number with OTP **123456**. Online payments use simulated UPI and a read-only test card. WhatsApp updates are local previews only.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run preview
```

Open [Store](http://127.0.0.1:4173) and [Admin](http://127.0.0.1:4173/admin/login) in separate tabs. Select **Open demo admin**. If already running, open the links directly.

The preview data under backend/data/preview persists between runs. Use Settings → Reset Demo Data only when you intend to replace the current store data with the starter catalogue and example records.

Run `npm.cmd test` and `npm.cmd run test:ui` to verify the backend and the built frontend. UI tests use a local Chrome browser and temporary test stores. Live Firebase, Razorpay and WhatsApp credentials are unnecessary. The earlier integration notes and adapters are reserved for future work.