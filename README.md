# BFC Workshop Booking (prototype)

A booking page for **Brutal Fight Club** boxing workshops. Visitors pick a workshop, choose a date and time slot, enter their details, pay, and get a confirmation with an e-ticket and a WhatsApp message.

This is a **front-end prototype**: payments and WhatsApp sending are simulated. Everything is in a single `index.html`, with no build step and no dependencies.

## Run it

Open `index.html` in a browser. To serve it locally instead:

```bash
python3 -m http.server 8000
```

To host it for free: in GitHub, go to **Settings → Pages**, choose **Deploy from branch** and select `main` / root. The booking link will be `https://<user>.github.io/bfc/`.

Deep link to a specific workshop (skips step 1):

```
index.html?workshop=fundamentals
```

## Booking flow

1. **Workshop**: cards with price, duration, level and capacity.
2. **Slot**: a 3-week date strip with availability dots, time slots with live seats-left counts, and a ticket quantity picker (max 4).
3. **Details**: name, WhatsApp number (+91, validated), email, experience level, injury notes, WhatsApp opt-in and waiver.
4. **Payment**: UPI, card or netbanking. Coupon codes are applied in the summary (`FIRSTPUNCH` = 10% off, `BFCSQUAD` = 15% off).
5. **Confirmation**: booking ID, e-ticket with a code to scan, a WhatsApp message preview, "Save ticket to my WhatsApp" (`wa.me`), an "Add to calendar" `.ics` download, and directions.

## Editing content

All workshop data is in the `CONFIG` object at the top of the `<script>` in `index.html`:
workshops, prices, capacity, weekly schedule (weekday → start times), venue, support WhatsApp number, coupons and booking window.
**The current values are placeholders.** Replace them with BFC's real details.

## What's simulated, and what to integrate next

| Area | Prototype behaviour | Production plan |
|---|---|---|
| Seats | Pseudo-random occupancy + bookings stored in `localStorage` | Backend DB (e.g. Supabase/Firebase) with atomic seat reservation |
| Payment | 3-second fake "processing" | Razorpay Checkout → verify the payment signature server-side → confirm the booking |
| WhatsApp | Message preview only | WhatsApp Business Cloud API (or Interakt/Gupshup/AiSensy) approved template, sent from a payment webhook |
| Ticket code | Visual placeholder | Real QR encoding the booking ID, scanned at check-in |
| Admin | — | Bookings list / check-in screen |
