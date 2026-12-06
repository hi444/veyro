import { NextResponse } from "next/server";
import { appOrigin, currentUser, unauthorized } from "@/lib/auth";
import { createCheckout, stripeEnabled } from "@/lib/billing";

/* Starts a Stripe Checkout for the $25/month plan and returns its URL. */
export async function POST() {
  const me = await currentUser();
  if (!me) return unauthorized();
  if (!stripeEnabled()) return NextResponse.json({ error: "Billing isn't set up yet." }, { status: 503 });
  try {
    const url = await createCheckout(me.business, me.email, await appOrigin());
    return NextResponse.json({ url });
  } catch {
    return NextResponse.json({ error: "We couldn't open checkout. Try again in a minute." }, { status: 502 });
  }
}
