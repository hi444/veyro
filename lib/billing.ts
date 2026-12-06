import "server-only";
import crypto from "node:crypto";
import { one, run, type Business } from "./db";
import { PRICE_PER_MONTH } from "./shared";

/* Stripe billing, called over Stripe's REST API (no SDK needed).
   Env: STRIPE_SECRET_KEY (sk_live_… or sk_test_…), STRIPE_WEBHOOK_SECRET (whsec_…),
        STRIPE_PRICE_ID (optional price_…; without it a $25/month price is sent with each checkout).
   Without STRIPE_SECRET_KEY nothing is locked: the dashboard falls back to the Payment Link. */

export const stripeEnabled = () => !!process.env.STRIPE_SECRET_KEY;

const PAYING = new Set(["active", "trialing"]);

export function billingFor(b: Business) {
  const status = b.subscription_status || "";
  const stripe = stripeEnabled();
  let state: "trial" | "active" | "past_due" | "locked" | "unmanaged";
  if (PAYING.has(status)) state = "active";
  else if (status === "past_due") state = "past_due";
  else if (Date.now() < b.trial_ends_at) state = "trial";
  else state = stripe ? "locked" : "unmanaged";
  return { state, stripe, hasCustomer: !!b.stripe_customer_id, periodEnd: b.current_period_end ?? null };
}

/* Shops whose trial is over and who aren't paying can't stamp or take new customers. */
export const isLocked = (b: Business) => billingFor(b).state === "locked";

type Params = { [k: string]: string | number | boolean | undefined | Params | Params[] | string[] };
function encode(obj: Params, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((item, i) => (typeof item === "object" ? encode(item, `${key}[${i}]`, out) : out.append(`${key}[${i}]`, String(item))));
    else if (typeof v === "object") encode(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

export async function stripe<T = Record<string, unknown>>(path: string, params?: Params, method: "GET" | "POST" = "POST"): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe isn't set up yet.");
  const base = process.env.STRIPE_API_BASE || "https://api.stripe.com";
  const body = params ? encode(params) : undefined;
  const url = method === "GET" && body ? `${base}/v1/${path}?${body}` : `${base}/v1/${path}`;
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${key}`, ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    body: method === "POST" ? body : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  if (!res.ok) {
    console.error("[veyro] stripe error", path, res.status, data.error?.message);
    throw new Error(data.error?.message || "Stripe request failed.");
  }
  return data as T;
}

export async function createCheckout(b: Business, email: string, origin: string) {
  const price = process.env.STRIPE_PRICE_ID;
  const session = await stripe<{ url: string }>("checkout/sessions", {
    mode: "subscription",
    line_items: [
      price
        ? { price, quantity: 1 }
        : { quantity: 1, price_data: { currency: "usd", unit_amount: PRICE_PER_MONTH * 100, recurring: { interval: "month" }, product_data: { name: "Veyro loyalty card" } } },
    ],
    ...(b.stripe_customer_id ? { customer: b.stripe_customer_id } : { customer_email: email }),
    client_reference_id: String(b.id),
    metadata: { business_id: String(b.id) },
    subscription_data: { metadata: { business_id: String(b.id), shop: b.slug } },
    allow_promotion_codes: true,
    success_url: `${origin}/billing/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/dashboard`,
  });
  return session.url;
}

export async function createPortal(b: Business, origin: string) {
  if (!b.stripe_customer_id) throw new Error("No billing account yet. Subscribe first.");
  const s = await stripe<{ url: string }>("billing_portal/sessions", { customer: b.stripe_customer_id, return_url: `${origin}/dashboard` });
  return s.url;
}

export type Subscription = {
  id: string;
  status: string;
  customer: string | { id: string };
  metadata?: Record<string, string>;
  current_period_end?: number;
  items?: { data?: { current_period_end?: number }[] };
};

/* Copies a subscription's state onto its shop. */
export async function syncSubscription(sub: Subscription, businessId?: number) {
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  let id = businessId ?? (Number(sub.metadata?.business_id) || undefined);
  if (!id && customer) id = (await one<{ id: number }>("SELECT id FROM businesses WHERE stripe_customer_id = ?", customer))?.id;
  if (!id) {
    console.warn("[veyro] subscription without a shop", sub.id);
    return;
  }
  const periodEnd = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  await run(
    "UPDATE businesses SET stripe_customer_id = ?, stripe_subscription_id = ?, subscription_status = ?, current_period_end = ? WHERE id = ?",
    customer ?? null, sub.id, sub.status, periodEnd ? periodEnd * 1000 : null, id
  );
}

/* Checks the Stripe-Signature header (HMAC-SHA256 of "timestamp.body"). */
export function verifyWebhook(raw: string, header: string | null, secret: string, toleranceSec = 300) {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]).filter((p) => p.length === 2 && p[0] === "t"));
  const t = Number(parts.t);
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > toleranceSec) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  return sigs.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}
