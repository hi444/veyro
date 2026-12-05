import "server-only";
import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { one, run, type Business } from "./db";

export const SESSION_COOKIE = "veyro_session";
const SESSION_DAYS = 30;

export function hashCode(email: string, code: string) {
  return crypto.createHash("sha256").update(`${email.toLowerCase()}:${code}`).digest("hex");
}

export function newCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("hex");
}

export async function createSession(userId: number) {
  const token = randomToken();
  const expires = Date.now() + SESSION_DAYS * 86400_000;
  await run("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)", token, userId, expires);
  return { token, expires };
}

export function sessionCookie(res: NextResponse, token: string, expires: number) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expires),
  });
}

export type Me = { userId: number; email: string; business: Business };

export async function currentUser(): Promise<Me | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const s = await one<{ user_id: number; email: string; business_id: number }>(
    `SELECT s.user_id, u.email, u.business_id FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > ?`,
    token,
    Date.now()
  );
  if (!s) return null;
  const business = await one<Business>("SELECT * FROM businesses WHERE id = ?", s.business_id);
  if (!business) return null;
  return { userId: s.user_id, email: s.email, business };
}

export function unauthorized() {
  return NextResponse.json({ error: "Please log in again." }, { status: 401 });
}

export async function appOrigin() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3100";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/* Sends the login code. Uses Resend when RESEND_API_KEY is set.
   In development without a key, the code is returned to the page instead. */
export async function sendCodeEmail(email: string, code: string): Promise<{ sent: boolean }> {
  const key = process.env.RESEND_API_KEY;
  const devSkip = process.env.NODE_ENV !== "production" && process.env.SEND_EMAIL_IN_DEV !== "1";
  if (!key || devSkip) {
    console.log(`[veyro] login code for ${email}: ${code}`);
    return { sent: false };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "Veyro <onboarding@resend.dev>",
      to: email,
      subject: `${code} is your Veyro code`,
      text: `Your Veyro code is ${code}. It expires in 10 minutes.`,
    }),
  });
  if (!res.ok) throw new Error(`Email failed: ${res.status}`);
  return { sent: true };
}
