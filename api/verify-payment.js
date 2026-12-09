// POST /api/verify-payment
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature } (exactly what Checkout returns)
// Returns: { ok: true, bookingId, method }
import crypto from "node:crypto";
import { razorpay, readJson, send, handler, env, HttpError, bookingIdFor } from "../lib/booking.js";

export function validSignature(orderId, paymentId, signature, secret) {
  const expected = crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(String(signature || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export default handler(async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = await readJson(req);
  if (!orderId || !paymentId || !signature) throw new HttpError(400, "Missing payment details");
  if (!validSignature(orderId, paymentId, signature, env("RAZORPAY_KEY_SECRET"))) {
    throw new HttpError(400, "Payment could not be verified");
  }

  // Look up the payment for the method (UPI, card…). Not essential, so don't fail the booking on it.
  let method = "Razorpay";
  try {
    const p = await razorpay("GET", `/payments/${encodeURIComponent(paymentId)}`);
    method = { upi: "UPI", card: "Card", netbanking: "Netbanking", wallet: "Wallet" }[p.method] || p.method || method;
  } catch (_) {}

  // TODO (with a database): mark the booking as paid here.
  // The WhatsApp confirmation is sent from the webhook (api/razorpay-webhook.js), which fires
  // even if the visitor closes the page before this call finishes.
  send(res, 200, { ok: true, bookingId: bookingIdFor(paymentId), method });
});
