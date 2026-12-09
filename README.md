# BFC Boxing Workshop Booking (prototype)

A booking page for the **Brutal Fight Club Boxing Basics Workshop** (₹299 per person). Visitors read what the workshop covers, pick a date and time slot, enter their details, pay, and get a confirmation with an e-ticket and a WhatsApp message.

This is a **front-end prototype**: payments and WhatsApp sending are simulated. Everything is in a single `index.html`, with no build step and no dependencies.

## Run it

Open `index.html` in a browser. To serve it locally instead:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

To host it for free: in GitHub, go to **Settings → Pages**, choose **Deploy from a branch** and select `main` / root. The booking link will be `https://rakshith1890.github.io/bfc/`.

## Booking flow

1. **Workshop**: overview of the Boxing Basics Workshop: what you'll learn, the 2-hour agenda, what's included and what to bring.
2. **Date & time**: a 3-week date strip with availability dots, time slots with seats-left counts, and a ticket quantity picker (max 4).
3. **Details**: name, WhatsApp number (+91, validated), email, experience level, injury notes, WhatsApp opt-in and waiver.
4. **Payment**: UPI, card or netbanking. Coupon codes are applied in the summary (sample codes in CONFIG: `FIRSTPUNCH`, `BFCSQUAD`).
5. **Confirmation**: booking ID, e-ticket with a code to scan, a WhatsApp message preview, "Save ticket to my WhatsApp" (`wa.me`), an "Add to calendar" `.ics` download, and directions.

## Editing content

All workshop data is in the `CONFIG` object at the top of the `<script>` in `index.html`:
price, capacity, weekly schedule (weekday → start times), what you'll learn, agenda, included items, what to bring, venue, support WhatsApp number, coupons and booking window.
**Some values are placeholders** (venue address, support number, timings). Replace them with BFC's real details.

## What's simulated, and what to integrate next

| Area | Prototype behaviour | Production plan |
|---|---|---|
| Seats | Pseudo-random occupancy + bookings stored in `localStorage` | Backend DB (e.g. Supabase/Firebase) with atomic seat reservation |
| Payment | 3-second fake "processing" | Razorpay Checkout → verify the payment signature server-side → confirm the booking |
| WhatsApp | Message preview only | WhatsApp Business Cloud API (or Interakt/Gupshup/AiSensy) approved template, sent from a payment webhook |
| Ticket code | Visual placeholder | Real QR encoding the booking ID, scanned at check-in |
| Admin | — | Bookings list / check-in screen |
