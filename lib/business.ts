import "server-only";
import crypto from "node:crypto";
import { all, one, run, type Business, type Customer } from "./db";
import { billingFor } from "./billing";
import { DEFAULT_REWARDS, INDUSTRIES, STAMP_OPTIONS, TRIAL_DAYS, isHexColor } from "./shared";

export async function slugify(name: string) {
  const base =
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "shop";
  let slug = base;
  for (let i = 2; await one("SELECT 1 FROM businesses WHERE slug = ?", slug); i++) slug = `${base}-${i}`;
  return slug;
}

export async function cardCode() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const pick = (n: number) => Array.from(crypto.randomBytes(n), (b) => abc[b % abc.length]).join("");
  let code = "";
  do code = `${pick(4)}-${pick(4)}`;
  while (await one("SELECT 1 FROM customers WHERE code = ?", code));
  return code;
}

const MAX_LOGO = 400_000; // characters of data URL, about 300 KB

/* Takes untrusted input and returns only the fields that are valid. */
export function cleanDesign(input: Record<string, unknown>) {
  const out: Partial<Pick<Business, "name" | "industry" | "color" | "logo" | "stamps_required" | "reward" | "join_bonus" | "ask_birthday" | "headline">> = {};
  if (typeof input.name === "string" && input.name.trim()) out.name = input.name.trim().slice(0, 40);
  if (typeof input.industry === "string" && (INDUSTRIES as readonly string[]).includes(input.industry)) out.industry = input.industry;
  if (isHexColor(input.color)) out.color = input.color.toLowerCase();
  if (input.logo === null || input.logo === "") out.logo = null;
  else if (typeof input.logo === "string" && /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(input.logo) && input.logo.length <= MAX_LOGO) out.logo = input.logo;
  const n = Number(input.stampsRequired ?? input.stamps_required);
  if (STAMP_OPTIONS.includes(n)) out.stamps_required = n;
  if (typeof input.reward === "string" && input.reward.trim()) out.reward = input.reward.trim().slice(0, 40);
  if (typeof input.joinBonus === "boolean") out.join_bonus = input.joinBonus ? 1 : 0;
  if (typeof input.askBirthday === "boolean") out.ask_birthday = input.askBirthday ? 1 : 0;
  if (typeof input.headline === "string") out.headline = input.headline.trim().slice(0, 80) || null;
  return out;
}

export async function createBusiness(email: string, payload: Record<string, unknown>) {
  const d = cleanDesign((payload.design as Record<string, unknown>) || {});
  const name = (typeof payload.shopName === "string" && payload.shopName.trim().slice(0, 40)) || d.name || "My shop";
  const industry = (typeof payload.industry === "string" && (INDUSTRIES as readonly string[]).includes(payload.industry) && payload.industry) || d.industry || "Other";
  const now = Date.now();
  const r = await run(
    `INSERT INTO businesses (slug, name, industry, color, logo, stamps_required, reward, join_bonus, ask_birthday, trial_ends_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?) RETURNING id`,
    await slugify(name),
    name,
    industry,
    d.color || "#3b16ff",
    d.logo ?? null,
    d.stamps_required || 10,
    d.reward || DEFAULT_REWARDS[industry] || "Free reward",
    now + TRIAL_DAYS * 86400_000,
    now
  );
  const businessId = Number(r[0].id);
  const u = await run("INSERT INTO users (email, business_id, created_at) VALUES (?, ?, ?) RETURNING id", email, businessId, now);
  return { businessId, userId: Number(u[0].id) };
}

export async function updateBusiness(id: number, fields: ReturnType<typeof cleanDesign> & { onboarded?: number }) {
  const keys = Object.keys(fields) as (keyof typeof fields)[];
  if (!keys.length) return;
  const sets = keys.map((k) => `${k} = ?`).join(", ");
  await run(`UPDATE businesses SET ${sets} WHERE id = ?`, ...keys.map((k) => (fields[k] ?? null) as string | number | null), id);
}

/* What the owner's dashboard and the setup wizard see. */
export function businessView(b: Business) {
  return {
    slug: b.slug,
    name: b.name,
    industry: b.industry,
    color: b.color,
    logo: b.logo,
    stampsRequired: b.stamps_required,
    reward: b.reward,
    joinBonus: !!b.join_bonus,
    askBirthday: !!b.ask_birthday,
    headline: b.headline,
    onboarded: !!b.onboarded,
    trialEndsAt: b.trial_ends_at,
    billing: billingFor(b),
  };
}

export function customerView(c: Customer) {
  return {
    id: c.id,
    code: c.code,
    firstName: c.first_name,
    birthday: c.birthday,
    stamps: c.stamps,
    totalVisits: c.total_visits,
    rewardsRedeemed: c.rewards_redeemed,
    lastVisitAt: c.last_visit_at,
    createdAt: c.created_at,
  };
}

const DAY = 86400_000;

/* A customer is "at risk" when they came at least twice and are now away
   more than twice their usual gap between visits (and at least 3 weeks). */
export function isAtRisk(c: Customer, now = Date.now()) {
  if (c.total_visits < 2 || !c.last_visit_at) return false;
  const usualGap = (c.last_visit_at - c.created_at) / Math.max(1, c.total_visits - 1);
  const away = now - c.last_visit_at;
  return away > Math.max(21 * DAY, usualGap * 2);
}

export async function stats(businessId: number) {
  const now = Date.now();
  const since30 = now - 30 * DAY;
  const customers = await all<Customer>("SELECT * FROM customers WHERE business_id = ?", businessId);
  const required = (await one<{ s: number }>("SELECT stamps_required AS s FROM businesses WHERE id = ?", businessId))?.s ?? 10;
  const count = async (type: string, since: number) =>
    (await one<{ n: number }>("SELECT COUNT(*) AS n FROM events WHERE business_id = ? AND type = ? AND created_at >= ?", businessId, type, since))!.n;

  const weeks = 8;
  const start = now - weeks * 7 * DAY;
  const evs = await all<{ created_at: number; type: string }>(
    "SELECT created_at, type FROM events WHERE business_id = ? AND created_at >= ? AND type IN ('stamp','join')",
    businessId,
    start
  );
  const perWeek = Array.from({ length: weeks }, (_, i) => ({ start: start + i * 7 * DAY, visits: 0, newCards: 0 }));
  for (const e of evs) {
    const i = Math.min(weeks - 1, Math.floor((e.created_at - start) / (7 * DAY)));
    if (e.type === "join") perWeek[i].newCards++;
    else perWeek[i].visits++;
  }

  const returning = customers.filter((c) => c.total_visits >= 2).length;
  const atRisk = customers.filter((c) => isAtRisk(c, now)).sort((a, b) => (a.last_visit_at ?? 0) - (b.last_visit_at ?? 0));

  const activity = await all<{ type: string; created_at: number; first_name: string; stamps: number }>(
    `SELECT e.type, e.created_at, c.first_name, c.stamps FROM events e JOIN customers c ON c.id = e.customer_id
     WHERE e.business_id = ? ORDER BY e.created_at DESC LIMIT 8`,
    businessId
  );

  return {
    activeCards: customers.length,
    newCards30: await count("join", since30),
    visits30: (await count("stamp", since30)) + (await count("join", since30)),
    rewards30: await count("reward", since30),
    returnRate: customers.length ? Math.round((returning / customers.length) * 100) : 0,
    rewardsReady: customers.filter((c) => c.stamps >= required).length,
    perWeek,
    atRisk: atRisk.slice(0, 6).map((c) => ({ ...customerView(c), awayDays: Math.floor((now - (c.last_visit_at ?? now)) / DAY) })),
    atRiskCount: atRisk.length,
    activity,
  };
}
