import { NextResponse } from "next/server";
import { currentUser, unauthorized } from "@/lib/auth";
import { isLocked } from "@/lib/billing";
import { customerView } from "@/lib/business";
import { one, run, tx, type Customer } from "@/lib/db";
import { STAMP_COOLDOWN_MS } from "@/lib/shared";

/* Accepts a card code ("ABCD-EFGH") or anything containing one, such as the card's URL from its QR. */
function extractCode(raw: unknown) {
  if (typeof raw !== "string") return "";
  const m = raw.toUpperCase().match(/([A-HJ-NP-Z2-9]{4})-?([A-HJ-NP-Z2-9]{4})\s*$/);
  return m ? `${m[1]}-${m[2]}` : "";
}

export async function POST(req: Request) {
  const me = await currentUser();
  if (!me) return unauthorized();
  if (isLocked(me.business)) return NextResponse.json({ error: "Your free week is over. Subscribe to keep stamping cards.", locked: true }, { status: 402 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const b = me.business;
  const code = extractCode(body.code);
  const c = code ? await one<Customer>("SELECT * FROM customers WHERE code = ? AND business_id = ?", code, b.id) : undefined;
  if (!c) return NextResponse.json({ error: "That card isn't one of yours. Check the code and try again." }, { status: 404 });

  const now = Date.now();
  if (body.action === "redeem") {
    if (c.stamps < b.stamps_required) return NextResponse.json({ error: `${c.first_name} needs ${b.stamps_required - c.stamps} more stamps first.` }, { status: 400 });
    await tx(async () => {
      await run("UPDATE customers SET stamps = stamps - ?, rewards_redeemed = rewards_redeemed + 1 WHERE id = ?", b.stamps_required, c.id);
      await run("INSERT INTO events (business_id, customer_id, type, created_at) VALUES (?, ?, 'reward', ?)", b.id, c.id, now);
    });
  } else {
    if (c.last_stamp_at && now - c.last_stamp_at < STAMP_COOLDOWN_MS && body.force !== true) {
      return NextResponse.json(
        { error: `${c.first_name} already got a stamp today.`, cooldown: true, customer: customerView(c) },
        { status: 409 }
      );
    }
    await tx(async () => {
      await run(
        "UPDATE customers SET stamps = LEAST(stamps + 1, ?), total_visits = total_visits + 1, last_visit_at = ?, last_stamp_at = ? WHERE id = ?",
        b.stamps_required, now, now, c.id
      );
      await run("INSERT INTO events (business_id, customer_id, type, created_at) VALUES (?, ?, 'stamp', ?)", b.id, c.id, now);
    });
  }
  const updated = (await one<Customer>("SELECT * FROM customers WHERE id = ?", c.id))!;
  return NextResponse.json({
    ok: true,
    action: body.action === "redeem" ? "redeem" : "stamp",
    customer: customerView(updated),
    rewardReady: updated.stamps >= b.stamps_required,
  });
}
