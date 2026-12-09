# BFC Boxing Workshop Booking (prototype)

A booking page for the **Brutal Fight Club Boxing Basics Workshop** (₹299 per person). Visitors read what the workshop covers, pick a date and time slot, enter their details, pay, and get a confirmation with an e-ticket and a WhatsApp message.

Payments run through **Razorpay Checkout**. WhatsApp sending and seat storage are not connected yet (see the table at the end). There is no build step and there are no dependencies.

## Project layout

```
index.html               the booking page (all UI, CONFIG at the top of the script)
api/create-order.js      creates a Razorpay order; the amount is calculated on the server
api/verify-payment.js    checks Razorpay's payment signature after checkout
api/razorpay-webhook.js  receives payment.captured: where saving the booking and WhatsApp go
lib/booking.js           prices, coupons and shared helpers for the API
test/api.test.js         API tests (Razorpay mocked): `npm test`
videos/                  2-second clips for the "Previous series" section (see videos/README.md)
```

## Razorpay setup (Vercel, free tier)

The `api/` folder runs as serverless functions on [Vercel](https://vercel.com), next to the page. No npm packages are needed.

1. **Get keys:** in the Razorpay Dashboard, switch to **Test mode**, then **Account & Settings → API Keys → Generate key**. Copy the Key ID (`rzp_test_…`) and Key Secret.
2. **Deploy:** on vercel.com, choose **Add New → Project**, then import this repo (or run `npx vercel` in this folder). No build settings are needed.
3. **Add environment variables** in Vercel → Project → **Settings → Environment Variables** (see `.env.example`):
   - `RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_SECRET`
   - `RAZORPAY_WEBHOOK_SECRET`: any long random string

   Then redeploy.
4. **Webhook:** in the Razorpay Dashboard → **Webhooks → Add new webhook**:
   - URL: `https://<your-project>.vercel.app/api/razorpay-webhook`
   - Secret: the same `RAZORPAY_WEBHOOK_SECRET`
   - Events: `payment.captured`, `payment.failed`
5. **Test:** open the site and book. In test mode, use Razorpay's test card `4111 1111 1111 1111` (any future expiry, any CVV) or UPI ID `success@razorpay`.
6. **Go live:** complete Razorpay KYC, generate **Live** keys, swap them into Vercel, add the webhook again in Live mode, and redeploy.

**Never put the Key Secret in `index.html`.** Only the server functions use it.

### Run locally

```bash
npx vercel dev
```

Put your test keys in `.env.local` first (copy `.env.example`). Opening `index.html` directly as a file, or adding `?demo=1` to the URL, runs in **demo mode**, where the payment is simulated.

### How a payment flows

1. The visitor clicks **Pay**, and the page calls `/api/create-order`. The server works out the amount (₹299 × tickets − coupon) and creates a Razorpay order, with the booking details saved in the order's notes.
2. Razorpay Checkout opens (UPI, cards, netbanking, wallets) with the visitor's name, email and phone prefilled.
3. On success, the page sends Razorpay's response to `/api/verify-payment`, which checks the HMAC signature before the confirmation screen is shown.
4. Razorpay also calls `/api/razorpay-webhook` (`payment.captured`). This fires even if the visitor closes the tab, so it's where the booking should be saved and the WhatsApp message sent.

## Booking flow

1. **Workshop**: overview of the Boxing Basics Workshop: what you'll learn, the 2-hour agenda, what's included and what to bring.
2. **Date & time**: a 3-week date strip with availability dots, time slots with seats-left counts, and a ticket quantity picker (max 4).
3. **Details**: name, WhatsApp number (+91, validated), email, experience level, injury notes, WhatsApp opt-in and waiver.
4. **Review & pay**: booking summary, then Razorpay Checkout. Coupon codes are applied in the summary and re-checked on the server (sample codes: `FIRSTPUNCH`, `BFCSQUAD`).
5. **Confirmation**: booking ID, e-ticket with a code to scan, a WhatsApp message preview, "Save ticket to my WhatsApp" (`wa.me`), an "Add to calendar" `.ics` download, and directions.

## Editing content

All workshop data is in the `CONFIG` object at the top of the `<script>` in `index.html`:
price, capacity, weekly schedule (weekday → start times), what you'll learn, agenda, included items, what to bring, venue, support WhatsApp number, coupons and booking window.
**Some values are placeholders** (venue address, support number, timings). Replace them with BFC's real details.
If you change the price or coupons, change them in `lib/booking.js` too: the server's numbers are what Razorpay charges.

## What's simulated, and what to integrate next

| Area | Prototype behaviour | Production plan |
|---|---|---|
| Seats & bookings | Seat counts are simulated; confirmed bookings are logged in Vercel's function logs | Database (e.g. Supabase) to store bookings and hold seats in `create-order` |
| Payment | **Done:** Razorpay Checkout, server-side order and signature verification, webhook | Go live with Live keys |
| WhatsApp | Message preview only | WhatsApp Business Cloud API (or Interakt/Gupshup/AiSensy) approved template, sent from `api/razorpay-webhook.js` |
| Ticket code | Visual placeholder | Real QR encoding the booking ID, scanned at check-in |
| Admin | — | Bookings list / check-in screen |
