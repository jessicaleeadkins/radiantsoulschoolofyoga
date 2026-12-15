import { NextResponse } from "next/server";
import { stripe, stripeReady } from "@/lib/stripe";
import { fulfillCheckout, recordPurchase, syncSubscription } from "@/lib/payments";

type Event = { id: string; type: string; data: { object: Record<string, unknown> } };

/**
 * Stripe tells us something happened. We don't trust the message itself: we fetch the event back
 * from Stripe with our secret key, and act on that copy.
 */
export async function POST(request: Request) {
  if (!stripeReady()) return NextResponse.json({ received: false }, { status: 503 });
  let id: string | undefined;
  try {
    id = ((await request.json()) as { id?: string }).id;
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  if (!id || !/^evt_[A-Za-z0-9]+$/.test(id)) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  try {
    const event = await stripe<Event>(`events/${id}`, {}, "GET");
    const obj = event.data.object;
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await fulfillCheckout(String(obj.id));
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(obj as Parameters<typeof syncSubscription>[0]);
        break;
      case "invoice.paid": {
        // Monthly renewals; the first payment is recorded with its checkout.
        const invoice = obj as { id: string; billing_reason?: string; amount_paid?: number; subscription?: string; parent?: { subscription_details?: { subscription?: string } } };
        if (invoice.billing_reason === "subscription_create") break;
        const subId = invoice.subscription ?? invoice.parent?.subscription_details?.subscription;
        if (!subId) break;
        const sub = await stripe<{ metadata?: { user_id?: string } }>(`subscriptions/${subId}`, {}, "GET");
        if (sub.metadata?.user_id) {
          await recordPurchase({ key: invoice.id, userId: sub.metadata.user_id, kind: "membership", amount: invoice.amount_paid ?? 0 });
        }
        break;
      }
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("stripe webhook failed", id, error instanceof Error ? error.message : error);
    // Stripe retries when we don't answer 2xx.
    return NextResponse.json({ error: "Not processed" }, { status: 500 });
  }
}
