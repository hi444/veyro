import { NextResponse } from "next/server";
import { currentUser, unauthorized } from "@/lib/auth";
import { run } from "@/lib/db";

/* Development only: ends the signed-in shop's free week now, to test what happens after the trial. */
export async function POST() {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Not available" }, { status: 404 });
  const me = await currentUser();
  if (!me) return unauthorized();
  await run("UPDATE businesses SET trial_ends_at = ? WHERE id = ?", Date.now() - 1000, me.business.id);
  return NextResponse.json({ ok: true });
}
