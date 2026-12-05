import { NextResponse } from "next/server";
import { currentUser, unauthorized } from "@/lib/auth";
import { stats } from "@/lib/business";

export async function GET() {
  const me = await currentUser();
  if (!me) return unauthorized();
  return NextResponse.json(await stats(me.business.id));
}
