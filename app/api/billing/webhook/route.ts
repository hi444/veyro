import { NextResponse } from "next/server";
import { stripe, syncSubscription, verifyWebhook, type Subscription } from "@/lib/billing";

/* Stripe calls this when a subscription starts, renews, fails or is cancelled.
   In Stripe: Developers → Webhooks → add https://YOUR-DOMAIN/api/billing/webhook with the events
   checkout.session.completed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted. */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook secret not set." }, { status: 503 });
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "Bad signature." }, { status: 400 });
  }
  const event = JSON.parse(raw) as { type: string; data: { object: Record<string, unknown> } };
  const obj = event.data.object;
  try {
    if (event.type === "checkout.session.completed" && obj.mode === "subscription" && typeof obj.subscription === "string") {
      const sub = await stripe<Subscription>(`subscriptions/${obj.subscription}`, undefined, "GET");
      await syncSubscription(sub, Number(obj.client_reference_id) || undefined);
    } else if (event.type.startsWith("customer.subscription.")) {
      await syncSubscription(obj as unknown as Subscription);
    }
  } catch (e) {
    console.error("[veyro] webhook failed", event.type, e);
    return NextResponse.json({ error: "Failed to process." }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
