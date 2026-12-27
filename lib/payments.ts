// Turning what Stripe confirmed into access: memberships and purchases.
import { stripe, syncClient, syncSecret } from "@/lib/stripe";
import type { createServerClient } from "@/lib/supabase/server";

type Subscription = {
  id: string;
  customer: string;
  status: string;
  metadata?: { user_id?: string; kind?: string; plan?: string };
  current_period_end?: number;
  items?: { data?: { current_period_end?: number }[] };
};
type Session = {
  id: string;
  mode: "payment" | "subscription" | "setup";
  status: string;
  payment_status: string;
  amount_total: number | null;
  customer: string | null;
  subscription: Subscription | string | null;
  metadata?: Record<string, string>;
};

function periodEnd(sub: Subscription): string | null {
  const end = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  return end ? new Date(end * 1000).toISOString() : null;
}

/** Record a membership's current state. The person comes from the subscription's metadata. */
export async function syncSubscription(sub: Subscription, userId = sub.metadata?.user_id): Promise<void> {
  // A tuition payment plan is a subscription too, but it isn't a membership.
  if (!userId || sub.metadata?.kind === "ytt_plan") return;
  const { error } = await syncClient().rpc("stripe_sync_membership", {
    p_secret: syncSecret(),
    p_user: userId,
    p_customer: sub.customer,
    p_subscription: sub.id,
    p_status: sub.status,
    p_period_end: periodEnd(sub),
    p_plan: sub.metadata?.plan === "teacher" || sub.metadata?.plan === "coach" ? sub.metadata.plan : "member",
  });
  if (error) throw new Error(`stripe_sync_membership: ${error.message}`);
}

export async function recordPurchase(p: {
  key: string;
  userId: string;
  kind: string;
  itemId?: string | null;
  attendance?: string | null;
  amount: number;
  list?: number | null;
}): Promise<void> {
  const { error } = await syncClient().rpc("stripe_sync_purchase", {
    p_secret: syncSecret(),
    p_session: p.key,
    p_user: p.userId,
    p_kind: p.kind,
    p_item: p.itemId ?? null,
    p_attendance: p.attendance ?? null,
    p_amount: p.amount,
    p_list: p.list ?? null,
  });
  if (error) throw new Error(`stripe_sync_purchase: ${error.message}`);
}

/**
 * Fulfil a finished checkout, asking Stripe for it rather than trusting what arrived.
 * Safe to run more than once (from the return page and from the webhook). Returns whose it was.
 */
export async function fulfillCheckout(sessionId: string): Promise<{ userId: string | null; kind: string | null; paid: boolean }> {
  const session = await stripe<Session>(`checkout/sessions/${sessionId}`, { expand: ["subscription"] }, "GET");
  const userId = session.metadata?.user_id ?? null;
  const kind = session.metadata?.kind ?? null;
  const paid = session.status === "complete" && (session.payment_status === "paid" || session.payment_status === "no_payment_required");
  if (!userId || !paid) return { userId, kind, paid };

  if (session.mode === "subscription" && session.subscription && typeof session.subscription !== "string" && kind === "membership") {
    await syncSubscription(session.subscription, userId);
  }
  await recordPurchase({
    key: session.id,
    userId,
    kind: kind ?? "membership",
    itemId: session.metadata?.item_id || null,
    attendance: session.metadata?.attendance || null,
    amount: session.amount_total ?? 0,
    list: session.metadata?.list_cents ? Number(session.metadata.list_cents) : null,
  });
  return { userId, kind, paid };
}

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** Their Stripe customer, created the first time they pay. */
export async function customerFor(
  supabase: Client,
  user: { id: string; email?: string | null },
): Promise<string> {
  const { data: m } = await supabase.from("memberships").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
  if (m?.stripe_customer_id) return m.stripe_customer_id;
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  const customer = await stripe<{ id: string }>("customers", {
    email: user.email ?? undefined,
    name: profile?.full_name ?? undefined,
    metadata: { user_id: user.id },
  });
  const { error } = await syncClient().rpc("stripe_sync_customer", { p_secret: syncSecret(), p_user: user.id, p_customer: customer.id });
  if (error) console.error("stripe_sync_customer failed", error.message);
  return customer.id;
}

