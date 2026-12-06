import { NextResponse } from "next/server";
import { appOrigin, currentUser, unauthorized } from "@/lib/auth";
import { createPortal, stripeEnabled } from "@/lib/billing";

/* Opens Stripe's billing page, where the owner can change their card, see invoices or cancel. */
export async function POST() {
  const me = await currentUser();
  if (!me) return unauthorized();
  if (!stripeEnabled()) return NextResponse.json({ error: "Billing isn't set up yet." }, { status: 503 });
  try {
    return NextResponse.json({ url: await createPortal(me.business, await appOrigin()) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "We couldn't open billing." }, { status: 502 });
  }
}
