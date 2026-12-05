import { NextResponse } from "next/server";
import { one } from "@/lib/db";

/* Public: the customer's own card polls this to update its stamps. */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const c = await one<{ stamps: number; rewards_redeemed: number }>("SELECT stamps, rewards_redeemed FROM customers WHERE code = ?", code.toUpperCase());
  if (!c) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ stamps: c.stamps, rewardsRedeemed: c.rewards_redeemed }, { headers: { "Cache-Control": "no-store" } });
}
