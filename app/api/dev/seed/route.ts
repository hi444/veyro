import { NextResponse } from "next/server";
import { currentUser, unauthorized } from "@/lib/auth";
import { cardCode } from "@/lib/business";
import { run, tx } from "@/lib/db";

const NAMES = ["Marcus", "Jaylen", "Sofia", "Diego", "Aaliyah", "Chris", "Tyler", "Maya", "Andre", "Kevin", "Brianna", "Luis", "Jordan", "Nia", "Omar", "Ethan", "Camila", "Isaiah", "Destiny", "Ryan", "Zoe", "Malik", "Hector", "Jasmine"];

/* Development only: fills the shop with sample customers so the dashboard has something to show. */
export async function POST() {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Not available" }, { status: 404 });
  const me = await currentUser();
  if (!me) return unauthorized();
  const b = me.business;
  const DAY = 86400_000;
  const now = Date.now();
  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  await tx(async () => {
    for (const name of NAMES) {
      const joined = now - Math.floor(10 + rnd() * 140) * DAY;
      const gap = (14 + rnd() * 28) * DAY;
      const lapsed = rnd() < 0.25;
      const end = lapsed ? joined + (now - joined) * (0.3 + rnd() * 0.3) : now;
      const r = await run(
        "INSERT INTO customers (business_id, code, first_name, birthday, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id",
        b.id, await cardCode(), `${name} ${String.fromCharCode(65 + Math.floor(rnd() * 26))}.`,
        `${String(1 + Math.floor(rnd() * 12)).padStart(2, "0")}-${String(1 + Math.floor(rnd() * 28)).padStart(2, "0")}`, joined
      );
      const id = Number(r[0].id);
      await run("INSERT INTO events (business_id, customer_id, type, created_at) VALUES (?, ?, 'join', ?)", b.id, id, joined);
      let stamps = b.join_bonus ? 1 : 0, visits = 1, redeemed = 0, last = joined;
      for (let t = joined + gap; t < end; t += gap * (0.7 + rnd() * 0.6)) {
        visits++; last = t;
        stamps++;
        await run("INSERT INTO events (business_id, customer_id, type, created_at) VALUES (?, ?, 'stamp', ?)", b.id, id, Math.floor(t));
        if (stamps >= b.stamps_required) {
          stamps -= b.stamps_required; redeemed++;
          await run("INSERT INTO events (business_id, customer_id, type, created_at) VALUES (?, ?, 'reward', ?)", b.id, id, Math.floor(t) + 60_000);
        }
      }
      await run("UPDATE customers SET stamps = ?, total_visits = ?, rewards_redeemed = ?, last_visit_at = ?, last_stamp_at = ? WHERE id = ?",
        stamps, visits, redeemed, Math.floor(last), visits > 1 ? Math.floor(last) : null, id);
    }
  });
  return NextResponse.json({ ok: true });
}
