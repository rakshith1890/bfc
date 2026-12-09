// POST /api/razorpay-webhook
// Set this URL in Razorpay Dashboard → Settings → Webhooks, with events: payment.captured, payment.failed.
// The signature is checked against the raw request body using RAZORPAY_WEBHOOK_SECRET.
import crypto from "node:crypto";
import { readRaw, send, env, bookingIdFor } from "../lib/booking.js";

export default async function webhook(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  try {
    const raw = await readRaw(req);
    const expected = crypto.createHmac("sha256", env("RAZORPAY_WEBHOOK_SECRET")).update(raw).digest("hex");
    const got = String(req.headers["x-razorpay-signature"] || "");
    if (expected.length !== got.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(got))) {
      return send(res, 400, { error: "Invalid signature" });
    }

    const event = JSON.parse(raw);
    const payment = event.payload?.payment?.entity;

    if (event.event === "payment.captured" && payment) {
      const n = payment.notes || {};
      const booking = {
        bookingId: bookingIdFor(payment.id),
        paymentId: payment.id,
        orderId: payment.order_id,
        amount: payment.amount / 100,
        method: payment.method,
        workshop: n.workshop, date: n.date, time: n.time, qty: n.qty,
        name: n.name, phone: n.phone, email: n.email,
        whatsappOptIn: n.whatsapp_opt_in === "yes",
      };
      console.log("BOOKING CONFIRMED", JSON.stringify(booking));
      // TODO: save the booking to a database.
      // TODO: if booking.whatsappOptIn, send the WhatsApp confirmation template to booking.phone.
    } else if (event.event === "payment.failed" && payment) {
      console.log("PAYMENT FAILED", payment.id, payment.error_description);
    }

    send(res, 200, { ok: true });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: "Webhook error" });
  }
}
