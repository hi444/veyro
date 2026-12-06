/* Shared between server and browser code. */

export const INDUSTRIES = [
  "Barbershop",
  "Hair or nail salon",
  "Restaurant",
  "Café",
  "Car detailing",
  "Gym or fitness",
  "Bakery",
  "Other",
] as const;

export const DEFAULT_REWARDS: Record<string, string> = {
  Barbershop: "Free haircut",
  "Hair or nail salon": "Free treatment",
  Restaurant: "Free main dish",
  Café: "Free coffee",
  "Car detailing": "Free interior detail",
  "Gym or fitness": "Free class",
  Bakery: "Free pastry",
  Other: "Free reward",
};

export const COLORS = ["#3b16ff", "#8a1fff", "#0077ff", "#e0262f", "#121426", "#0f7a5c", "#d8761a"];

export const STAMP_OPTIONS = [5, 6, 8, 10, 12];

export const TRIAL_DAYS = 7;
/* Stripe Payment Link for the $25/month plan. The free week happens in the app with no card,
   so this link charges right away. client_reference_id lets you match a payment to a shop in Stripe. */
export const STRIPE_PAYMENT_LINK = "https://buy.stripe.com/4gM5kDaXZ66E4LS9cN4ko08";
export function subscribeUrl(email: string, slug: string) {
  const u = new URL(STRIPE_PAYMENT_LINK);
  if (email) u.searchParams.set("prefilled_email", email);
  u.searchParams.set("client_reference_id", slug.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 200));
  return u.toString();
}
export const PRICE_PER_MONTH = 25;
export const STAMP_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export type CardLook = {
  name: string;
  industry: string;
  color: string;
  logo: string | null;
  stampsRequired: number;
  reward: string;
};

export function initials(name: string) {
  const w = name.trim().split(/\s+/).filter(Boolean);
  return ((w[0] || "V")[0] + (w[1] ? w[1][0] : "")).toUpperCase();
}

export function isHexColor(s: unknown): s is string {
  return typeof s === "string" && /^#[0-9a-fA-F]{6}$/.test(s);
}

export function timeAgo(ms: number | null, now = Date.now()) {
  if (!ms) return "never";
  const s = Math.max(0, (now - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  if (d === 1) return "yesterday";
  if (d < 14) return `${d} days ago`;
  if (d < 70) return `${Math.floor(d / 7)} wks ago`;
  return `${Math.floor(d / 30)} months ago`;
}
