// Why people cancel: Stripe asks in its cancel step, and we read the answers back for the Payments page.
import { stripe } from "@/lib/stripe";

/** The short survey on Stripe's cancel step. Answering is optional; there's room for a comment. */
export const CANCEL_FEATURE = {
  enabled: true,
  mode: "at_period_end",
  cancellation_reason: {
    enabled: true,
    options: ["too_expensive", "unused", "missing_features", "switched_service", "low_quality", "customer_service", "too_complex", "other"],
  },
};

const REASON: Record<string, string> = {
  too_expensive: "It's too expensive",
  unused: "No longer needs it",
  missing_features: "Needs more features",
  switched_service: "Found an alternative",
  low_quality: "Quality was lacking",
  customer_service: "Customer service was lacking",
  too_complex: "Too complex to use",
  other: "Other reason",
};
const PLAN: Record<string, string> = { teacher: "Teacher membership", coach: "Cue Coach" };

/** Turn the survey on for a billing page made before it existed. Never gets in the way of opening that page. */
export async function ensureCancelSurvey(config: string): Promise<void> {
  try {
    const now = await stripe<{ features?: { subscription_cancel?: { cancellation_reason?: { enabled?: boolean } } } }>(
      `billing_portal/configurations/${config}`,
      {},
      "GET",
    );
    if (now.features?.subscription_cancel?.cancellation_reason?.enabled) return;
    await stripe(`billing_portal/configurations/${config}`, { features: { subscription_cancel: CANCEL_FEATURE } });
  } catch (error) {
    console.error("ensureCancelSurvey failed", error instanceof Error ? error.message : error);
  }
}

type Sub = {
  id: string;
  status: string;
  cancel_at_period_end?: boolean;
  cancel_at?: number | null;
  canceled_at?: number | null;
  metadata?: { user_id?: string; kind?: string; plan?: string };
  cancellation_details?: { comment?: string | null; feedback?: string | null; reason?: string | null } | null;
};
export type Cancellation = { id: string; userId: string; plan: string; reason: string; comment: string | null; at: string | null };

/** Memberships and Cue Coach plans that were cancelled (even if the paid time isn't over), newest first. */
export function cancellationsFrom(subs: Sub[]): Cancellation[] {
  return subs
    .filter((s) => s.metadata?.user_id && s.metadata.kind !== "ytt_plan")
    .filter((s) => s.status === "canceled" || s.cancel_at_period_end || s.cancel_at)
    .sort((a, b) => (b.canceled_at ?? 0) - (a.canceled_at ?? 0))
    .map((s) => {
      const d = s.cancellation_details;
      return {
        id: s.id,
        userId: s.metadata!.user_id!,
        plan: PLAN[s.metadata?.plan ?? ""] ?? "Membership",
        reason: d?.feedback ? (REASON[d.feedback] ?? "Other reason") : d?.reason === "payment_failed" ? "Ended after a failed payment" : "No reason given",
        comment: d?.comment?.trim() || null,
        at: s.canceled_at ? new Date(s.canceled_at * 1000).toISOString() : null,
      };
    });
}

/** Read them from Stripe; null when Stripe can't be reached. */
export async function loadCancellations(): Promise<Cancellation[] | null> {
  try {
    const all: Sub[] = [];
    for (let page = 0; page < 5; page++) {
      const got = await stripe<{ data: Sub[]; has_more?: boolean }>(
        "subscriptions",
        { status: "all", limit: 100, starting_after: all.at(-1)?.id },
        "GET",
      );
      all.push(...got.data);
      if (!got.has_more || !got.data.length) break;
    }
    return cancellationsFrom(all);
  } catch (error) {
    console.error("loadCancellations failed", error instanceof Error ? error.message : error);
    return null;
  }
}
