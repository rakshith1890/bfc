// POST /api/create-order
// Body: { workshopId, date, time, qty, coupon, name, phone, email, level, notes, waOptIn }
// Returns: { orderId, amount, currency, keyId }, or { free: true, bookingId } when the total is ₹0
import crypto from "node:crypto";
import { quote, razorpay, readJson, send, handler, env, HttpError, bookingIdFor } from "../lib/booking.js";

const clip = (v, n) => String(v ?? "").slice(0, n);

export default handler(async (req, res) => {
  const b = await readJson(req);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || "") || !/^\d{2}:\d{2}$/.test(b.time || "")) throw new HttpError(400, "Pick a date and time");
  if (!/^[6-9]\d{9}$/.test(b.phone || "")) throw new HttpError(400, "Enter a valid 10-digit mobile number");
  if (clip(b.name, 80).trim().length < 2) throw new HttpError(400, "Enter your name");

  const q = quote(b);
  // TODO (with a database): check and hold seats for this slot here, before taking payment.

  // Free workshop: there is nothing to charge (Razorpay rejects ₹0 orders), so confirm the booking directly.
  if (q.total === 0) {
    const bookingId = bookingIdFor(crypto.randomBytes(6).toString("hex"));
    console.log("FREE BOOKING CONFIRMED", JSON.stringify({
      bookingId, workshop: q.workshop.title, date: b.date, time: b.time, qty: q.qty,
      name: clip(b.name, 80).trim(), phone: "91" + b.phone, email: clip(b.email, 120), whatsappOptIn: !!b.waOptIn,
    }));
    // TODO: save the booking to a database and send the WhatsApp confirmation, as the webhook does for paid bookings.
    return send(res, 200, { free: true, bookingId });
  }

  const order = await razorpay("POST", "/orders", {
    amount: q.total * 100, // paise
    currency: "INR",
    receipt: `bfc_${Date.now()}`,
    notes: {
      // Razorpay keeps these on the order; the webhook reads them back.
      workshop: q.workshop.title,
      date: b.date,
      time: b.time,
      qty: String(q.qty),
      coupon: q.coupon || "",
      name: clip(b.name, 80).trim(),
      phone: "91" + b.phone,
      email: clip(b.email, 120),
      level: clip(b.level, 40),
      notes: clip(b.notes, 200),
      whatsapp_opt_in: b.waOptIn ? "yes" : "no",
    },
  });

  send(res, 200, {
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: env("RAZORPAY_KEY_ID"), // the key id is public; the secret never leaves the server
  });
});
