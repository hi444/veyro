import { NextResponse } from "next/server";
import { createSession, hashCode, sessionCookie } from "@/lib/auth";
import { createBusiness } from "@/lib/business";
import { one, run, tx } from "@/lib/db";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const code = typeof body.code === "string" ? body.code.replace(/\D/g, "") : "";

  const row = await one<{ id: number; code_hash: string; payload: string | null; attempts: number; expires_at: number }>(
    "SELECT id, code_hash, payload, attempts, expires_at FROM login_codes WHERE email = ? ORDER BY id DESC LIMIT 1",
    email
  );
  if (!row || row.expires_at < Date.now()) return NextResponse.json({ error: "That code has expired. Ask for a new one." }, { status: 400 });
  if (row.attempts >= 5) return NextResponse.json({ error: "Too many tries. Ask for a new code." }, { status: 429 });
  if (hashCode(email, code) !== row.code_hash) {
    await run("UPDATE login_codes SET attempts = attempts + 1 WHERE id = ?", row.id);
    return NextResponse.json({ error: "That code isn't right. Check the email and try again." }, { status: 400 });
  }

  const result = await tx(async () => {
    await run("DELETE FROM login_codes WHERE email = ?", email);
    let user = await one<{ id: number; business_id: number }>("SELECT id, business_id FROM users WHERE email = ?", email);
    let isNew = false;
    if (!user) {
      if (!row.payload) return null;
      const created = await createBusiness(email, JSON.parse(row.payload));
      user = { id: created.userId, business_id: created.businessId };
      isNew = true;
    }
    const onboarded = (await one<{ onboarded: number }>("SELECT onboarded FROM businesses WHERE id = ?", user.business_id))?.onboarded;
    return { userId: user.id, redirect: isNew || !onboarded ? "/onboarding" : "/dashboard" };
  });
  if (!result) return NextResponse.json({ error: "Something went wrong. Start again." }, { status: 400 });

  const { token, expires } = await createSession(result.userId);
  const res = NextResponse.json({ ok: true, redirect: result.redirect });
  sessionCookie(res, token, expires);
  return res;
}
