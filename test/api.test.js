// Unit tests for the API functions, with the Razorpay REST API mocked. Run: npm test
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { Readable } from "node:stream";

process.env.RAZORPAY_KEY_ID = "rzp_test_KEY";
process.env.RAZORPAY_KEY_SECRET = "test_secret";
process.env.RAZORPAY_WEBHOOK_SECRET = "hook_secret";

const calls = [];
globalThis.fetch = async (url, opts = {}) => {
  calls.push({ url, opts });
  if (url.endsWith("/orders")) {
    const body = JSON.parse(opts.body);
    return new Response(JSON.stringify({ id: "order_TEST123", amount: body.amount, currency: body.currency }), { status: 200 });
  }
  if (url.includes("/payments/")) return new Response(JSON.stringify({ method: "upi" }), { status: 200 });
  return new Response("{}", { status: 404 });
};

const { default: createOrder } = await import("../api/create-order.js");
const { default: verify } = await import("../api/verify-payment.js");
const { default: webhook } = await import("../api/razorpay-webhook.js");
const { WORKSHOPS } = await import("../lib/booking.js");

// The workshop is free this batch; the paid tests below run against a ₹299 price so the payment path stays covered.
const livePrice = WORKSHOPS["boxing-basics"].price;
WORKSHOPS["boxing-basics"].price = 299;

function call(fn, body, { method = "POST", headers = {}, raw } = {}) {
  const payload = raw ?? JSON.stringify(body ?? {});
  const req = Readable.from([payload]);
  Object.assign(req, { method, headers, setEncoding() {} });
  return new Promise(resolve => {
    const res = {
      statusCode: 200, headers: {},
      setHeader(k, v) { this.headers[k] = v; },
      end(s) { resolve({ status: this.statusCode, body: JSON.parse(s) }); },
    };
    fn(req, res);
  });
}

const good = { workshopId: "boxing-basics", date: "2026-12-12", time: "17:00", qty: 2, name: "Arjun Sharma", phone: "9876543210", email: "a@b.co", waOptIn: true };
let passed = 0;
const test = async (name, f) => { await f(); passed++; console.log("✓", name); };

await test("create-order charges the server price (2 × ₹299 = 59800 paise)", async () => {
  const r = await call(createOrder, good);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { orderId: "order_TEST123", amount: 59800, currency: "INR", keyId: "rzp_test_KEY" });
  const sent = JSON.parse(calls.at(-1).opts.body);
  assert.equal(sent.notes.phone, "919876543210");
  assert.match(calls.at(-1).opts.headers.Authorization, /^Basic /);
});

await test("create-order ignores any amount sent by the browser", async () => {
  const r = await call(createOrder, { ...good, qty: 1, amount: 100, price: 1 });
  assert.equal(r.body.amount, 29900);
});

await test("create-order applies coupons server-side", async () => {
  const r = await call(createOrder, { ...good, qty: 2, coupon: "firstpunch" });
  assert.equal(r.body.amount, 53800); // 598 - 60
});

await test("create-order rejects bad input", async () => {
  assert.equal((await call(createOrder, { ...good, qty: 9 })).status, 400);
  assert.equal((await call(createOrder, { ...good, coupon: "FREE100" })).status, 400);
  assert.equal((await call(createOrder, { ...good, phone: "12345" })).status, 400);
  assert.equal((await call(createOrder, { ...good, workshopId: "nope" })).status, 400);
  assert.equal((await call(createOrder, good, { method: "GET" })).status, 405);
});

await test("verify-payment accepts a valid Razorpay signature", async () => {
  const sig = crypto.createHmac("sha256", "test_secret").update("order_TEST123|pay_ABCDEF123456").digest("hex");
  const r = await call(verify, { razorpay_order_id: "order_TEST123", razorpay_payment_id: "pay_ABCDEF123456", razorpay_signature: sig });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, bookingId: "FC-EF123456", method: "UPI" });
});

await test("verify-payment rejects a forged signature", async () => {
  const r = await call(verify, { razorpay_order_id: "order_TEST123", razorpay_payment_id: "pay_X", razorpay_signature: "deadbeef" });
  assert.equal(r.status, 400);
  assert.equal(r.body.ok, undefined);
});

await test("webhook verifies its signature and accepts payment.captured", async () => {
  const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_ABCDEF123456", order_id: "order_TEST123", amount: 59800, method: "upi", notes: { name: "Arjun", phone: "919876543210", whatsapp_opt_in: "yes" } } } } });
  const sig = crypto.createHmac("sha256", "hook_secret").update(raw).digest("hex");
  const log = console.log; console.log = () => {};
  const ok = await call(webhook, null, { raw, headers: { "x-razorpay-signature": sig } });
  const bad = await call(webhook, null, { raw, headers: { "x-razorpay-signature": "0".repeat(64) } });
  console.log = log;
  assert.equal(ok.status, 200);
  assert.equal(bad.status, 400);
});

await test("missing keys give a clear server error, not a crash", async () => {
  const k = process.env.RAZORPAY_KEY_SECRET; delete process.env.RAZORPAY_KEY_SECRET;
  const r = await call(createOrder, good);
  process.env.RAZORPAY_KEY_SECRET = k;
  assert.equal(r.status, 500);
  assert.match(r.body.error, /RAZORPAY_KEY_SECRET/);
});

await test("free workshop books directly without calling Razorpay", async () => {
  WORKSHOPS["boxing-basics"].price = 0;
  const before = calls.length;
  const log = console.log; console.log = () => {};
  const r = await call(createOrder, good);
  console.log = log;
  WORKSHOPS["boxing-basics"].price = 299;
  assert.equal(r.status, 200);
  assert.equal(r.body.free, true);
  assert.match(r.body.bookingId, /^FC-[0-9A-F]{8}$/);
  assert.equal(calls.length, before, "no Razorpay call for a free booking");
});

await test("the live workshop price is free or a whole rupee amount Razorpay accepts", async () => {
  assert.ok(livePrice === 0 || (Number.isInteger(livePrice) && livePrice >= 1), `unexpected price ${livePrice}`);
});

console.log(`\n${passed} tests passed`);
