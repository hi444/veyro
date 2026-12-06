import { NextResponse } from "next/server";
import { isLocked } from "@/lib/billing";
import { cardCode } from "@/lib/business";
import { one, run, tx, type Business } from "@/lib/db";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = await one<Business>("SELECT * FROM businesses WHERE slug = ?", slug);
  if (!b) return NextResponse.json({ error: "This shop doesn't exist." }, { status: 404 });
  if (isLocked(b)) return NextResponse.json({ error: "This shop's stamp card is paused right now." }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const firstName = typeof body.firstName === "string" ? body.firstName.trim().slice(0, 40) : "";
  if (!firstName) return NextResponse.json({ error: "Please add your first name." }, { status: 400 });
  let birthday: string | null = null;
  if (typeof body.birthday === "string" && body.birthday) {
    if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(body.birthday)) return NextResponse.json({ error: "Pick your birthday month and day." }, { status: 400 });
    birthday = body.birthday;
  }

  const code = await tx(async () => {
    const now = Date.now();
    const code = await cardCode();
    const bonus = b.join_bonus ? 1 : 0;
    const r = await run(
      `INSERT INTO customers (business_id, code, first_name, birthday, stamps, total_visits, last_visit_at, last_stamp_at, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?) RETURNING id`,
      b.id, code, firstName, birthday, bonus, now, bonus ? now : null, now
    );
    await run("INSERT INTO events (business_id, customer_id, type, created_at) VALUES (?, ?, 'join', ?)", b.id, Number(r[0].id), now);
    return code;
  });
  return NextResponse.json({ ok: true, code });
}
