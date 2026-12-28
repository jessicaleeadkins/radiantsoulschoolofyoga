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
      case "checkout.session.async_payment_succeeded": {
        const done = await fulfillCheckout(String(obj.id));
        // A plan's first payment came with checkout; a plan of one payment would end here.
        if (done.kind === "ytt_plan" && typeof obj.subscription === "string") {
          const months = Number((obj.metadata as { plan_months?: string } | undefined)?.plan_months ?? 0);
          if (months) await endPlanWhenPaid(obj.subscription, months);
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        // An event holds the plan as it was then, and Stripe can resend old ones late or out of order.
        // Record the plan as it is now, so an old event can't end a live membership.
        await syncSubscription(await stripe<Parameters<typeof syncSubscription>[0]>(`subscriptions/${String(obj.id)}`, {}, "GET"));
        break;
      case "invoice.paid": {
        // Monthly renewals; the first payment is recorded with its checkout.
        const invoice = obj as { id: string; billing_reason?: string; amount_paid?: number; subscription?: string; parent?: { subscription_details?: { subscription?: string } } };
        if (invoice.billing_reason === "subscription_create") break;
        const subId = invoice.subscription ?? invoice.parent?.subscription_details?.subscription;
        if (!subId) break;
        const sub = await stripe<{ id: string; metadata?: { user_id?: string; kind?: string; enrolment_id?: string; plan_months?: string } }>(
          `subscriptions/${subId}`,
          {},
          "GET",
        );
        const userId = sub.metadata?.user_id;
        if (!userId) break;
        if (sub.metadata?.kind === "ytt_plan") {
          await recordPurchase({ key: invoice.id, userId, kind: "ytt_plan", itemId: sub.metadata.enrolment_id, amount: invoice.amount_paid ?? 0 });
          await endPlanWhenPaid(sub.id, Number(sub.metadata.plan_months));
        } else {
          await recordPurchase({ key: invoice.id, userId, kind: "membership", amount: invoice.amount_paid ?? 0 });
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

/** After the last monthly tuition payment, stop the plan so nothing more is charged. */
async function endPlanWhenPaid(subscriptionId: string, months: number) {
  if (!months) return;
  const paid = await stripe<{ data: unknown[] }>("invoices", { subscription: subscriptionId, status: "paid", limit: 100 }, "GET");
  if (paid.data.length >= months) {
    await stripe(`subscriptions/${subscriptionId}`, { cancel_at_period_end: true });
  }
}
