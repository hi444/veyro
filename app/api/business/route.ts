import { NextResponse } from "next/server";
import { appOrigin, currentUser, unauthorized } from "@/lib/auth";
import { businessView, cleanDesign, updateBusiness } from "@/lib/business";
import { one, type Business } from "@/lib/db";

export async function GET() {
  const me = await currentUser();
  if (!me) return unauthorized();
  return NextResponse.json({ business: businessView(me.business), email: me.email, origin: await appOrigin() });
}

export async function PUT(req: Request) {
  const me = await currentUser();
  if (!me) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const fields: ReturnType<typeof cleanDesign> & { onboarded?: number } = cleanDesign(body);
  if (body.onboarded === true) fields.onboarded = 1;
  await updateBusiness(me.business.id, fields);
  const b = (await one<Business>("SELECT * FROM businesses WHERE id = ?", me.business.id))!;
  return NextResponse.json({ business: businessView(b) });
}
