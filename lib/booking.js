// Server-side source of truth for prices. The browser never decides the amount.
// Keep these in step with CONFIG in index.html.
export const WORKSHOPS = {
  "boxing-basics": { title: "Boxing Basics Workshop", price: 1 }, // TEST: ₹1 to try Razorpay; set back to 0 for the free batch (usual price ₹500)
};

export const COUPONS = { FIRSTPUNCH: 10, BFCSQUAD: 15 }; // code -> percent off

export const MAX_TICKETS = 4;

export function quote({ workshopId, qty, coupon }) {
  const w = WORKSHOPS[workshopId];
  if (!w) throw new HttpError(400, "Unknown workshop");
  const n = Number(qty);
  if (!Number.isInteger(n) || n < 1 || n > MAX_TICKETS) throw new HttpError(400, `Tickets must be 1 to ${MAX_TICKETS}`);
  const code = coupon ? String(coupon).toUpperCase() : null;
  if (code && !COUPONS[code]) throw new HttpError(400, "Invalid coupon code");
  const sub = w.price * n;
  const disc = code ? Math.round((sub * COUPONS[code]) / 100) : 0;
  return { workshop: w, qty: n, coupon: code, total: sub - disc };
}

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function env(name) {
  const v = process.env[name];
  if (!v) throw new HttpError(500, `Server is missing ${name}`);
  return v;
}

// Basic-auth call to the Razorpay REST API.
export async function razorpay(method, path, body) {
  const auth = Buffer.from(`${env("RAZORPAY_KEY_ID")}:${env("RAZORPAY_KEY_SECRET")}`).toString("base64");
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("Razorpay API error", res.status, data);
    throw new HttpError(502, "Payment provider error. Please try again.");
  }
  return data;
}

export async function readJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  const raw = await readRaw(req);
  return raw ? JSON.parse(raw) : {};
}

export function readRaw(req) {
  return new Promise((ok, fail) => {
    let data = "";
    req.setEncoding("utf8");
    req.on("data", c => (data += c));
    req.on("end", () => ok(data));
    req.on("error", fail);
  });
}

export function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(obj));
}

// Wrap a handler: POST only, JSON errors.
export function handler(fn) {
  return async (req, res) => {
    if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
    try {
      await fn(req, res);
    } catch (e) {
      if (!(e instanceof HttpError)) console.error(e);
      send(res, e.status || 500, { error: e instanceof HttpError ? e.message : "Something went wrong" });
    }
  };
}

export const bookingIdFor = paymentId => "FC-" + String(paymentId).replace(/^pay_/, "").slice(-8).toUpperCase();
