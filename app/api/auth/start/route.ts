import { NextResponse } from "next/server";
import { hashCode, newCode, sendCodeEmail } from "@/lib/auth";
import { one, run } from "@/lib/db";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const mode = body.mode === "signup" ? "signup" : "login";
  if (!EMAIL_RE.test(email) || email.length > 120) return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });

  const exists = !!(await one("SELECT 1 FROM users WHERE email = ?", email));
  if (mode === "signup" && exists) return NextResponse.json({ error: "There's already an account with that email. Log in instead.", login: true }, { status: 409 });
  if (mode === "login" && !exists) return NextResponse.json({ error: "No account with that email yet. Start your free week instead.", signup: true }, { status: 404 });

  if (mode === "signup") {
    const shop = typeof body.shopName === "string" ? body.shopName.trim() : "";
    if (!shop) return NextResponse.json({ error: "Please add your shop's name." }, { status: 400 });
  }

  const recent = await one<{ created_at: number }>("SELECT created_at FROM login_codes WHERE email = ? ORDER BY id DESC LIMIT 1", email);
  if (recent && Date.now() - recent.created_at < 30_000) return NextResponse.json({ error: "We just sent a code. Wait 30 seconds before asking for another." }, { status: 429 });

  const code = newCode();
  const payload = mode === "signup" ? JSON.stringify({ shopName: body.shopName, industry: body.industry, design: body.design ?? {} }) : null;
  await run("DELETE FROM login_codes WHERE email = ?", email);
  await run(
    "INSERT INTO login_codes (email, code_hash, payload, expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
    email,
    hashCode(email, code),
    payload,
    Date.now() + 10 * 60_000,
    Date.now()
  );

  try {
    const { sent } = await sendCodeEmail(email, code);
    if (!sent && process.env.NODE_ENV === "production") {
      return NextResponse.json({ error: "Email sending isn't set up yet." }, { status: 503 });
    }
    return NextResponse.json({ ok: true, devCode: sent ? undefined : code });
  } catch {
    return NextResponse.json({ error: "We couldn't send the email. Try again in a minute." }, { status: 502 });
  }
}
