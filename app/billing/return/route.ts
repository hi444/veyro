import { NextResponse } from "next/server";
import { appOrigin, currentUser } from "@/lib/auth";
import { stripe, syncSubscription, type Subscription } from "@/lib/billing";

/* Stripe sends the owner here after paying. The subscription is saved straight away,
   so the dashboard unlocks even if the webhook arrives a little later. */
export async function GET(req: Request) {
  const origin = await appOrigin();
  const id = new URL(req.url).searchParams.get("session_id") || "";
  const me = await currentUser();
  if (!me) return NextResponse.redirect(`${origin}/login`);
  if (/^cs_[A-Za-z0-9_]+$/.test(id)) {
    try {
      const s = await stripe<{ client_reference_id: string | null; subscription: Subscription | string | null }>(
        `checkout/sessions/${id}`, { expand: ["subscription"] }, "GET"
      );
      if (s.client_reference_id === String(me.business.id) && s.subscription && typeof s.subscription === "object") {
        await syncSubscription(s.subscription, me.business.id);
        return NextResponse.redirect(`${origin}/dashboard?billing=success`);
      }
    } catch {}
  }
  return NextResponse.redirect(`${origin}/dashboard?billing=pending`);
}
