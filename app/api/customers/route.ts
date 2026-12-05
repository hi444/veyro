import { NextResponse } from "next/server";
import { currentUser, unauthorized } from "@/lib/auth";
import { customerView, isAtRisk } from "@/lib/business";
import { all, type Customer } from "@/lib/db";

export async function GET(req: Request) {
  const me = await currentUser();
  if (!me) return unauthorized();
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const rows = q
    ? await all<Customer>(
        "SELECT * FROM customers WHERE business_id = ? AND (first_name ILIKE ? OR code ILIKE ?) ORDER BY last_visit_at DESC NULLS LAST LIMIT 500",
        me.business.id, `%${q}%`, `%${q.toUpperCase()}%`
      )
    : await all<Customer>("SELECT * FROM customers WHERE business_id = ? ORDER BY last_visit_at DESC NULLS LAST LIMIT 500", me.business.id);
  const now = Date.now();
  return NextResponse.json({
    customers: rows.map((c) => ({ ...customerView(c), atRisk: isAtRisk(c, now) })),
  });
}
