"use server";

import { createServerClient } from "@/lib/supabase/server";
import { stripe, stripeReady } from "@/lib/stripe";
import { ensureCancelSurvey } from "@/lib/cancellations";
import { customerFor } from "@/lib/payments";
import { siteUrl } from "@/lib/site";
import { CUE_COACH_NAME, livePlan } from "@/lib/cue-coach";

type Result = { ok: true; url: string } | { ok: false; error: string };
const NOT_READY_TEXT = "Payments aren't set up yet. Please check back soon.";
const NOT_READY: Result = { ok: false, error: NOT_READY_TEXT };
const SCHOLARSHIP = "Your membership funds scholarships, community outreach and accessible programming. Thank you.";
const COACH_THANKS = "Cue Coach by Radiant Soul is sold by Jessica Adkins, LLC. It supports the school's scholarships. Thank you.";

async function me() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

/**
 * Start a plan: Stripe's checkout page. The $25 membership is monthly or yearly; the Teacher membership
 * (everything in the membership plus the Cue Coach) is monthly, for teachers who confirm they're certified;
 * Cue Coach on its own is monthly or yearly.
 */
export async function startMembership(
  interval: "month" | "year",
  plan: "member" | "teacher" | "coach" = "member",
  certified = false,
): Promise<Result> {
  if (!stripeReady()) return NOT_READY;
  const teacher = plan === "teacher";
  const coach = plan === "coach";
  if (teacher && !certified) return { ok: false, error: "Please confirm you're a certified yoga teacher." };
  if (teacher && interval !== "month") return { ok: false, error: "The Teacher membership is monthly." };
  const { supabase, user } = await me();
  if (!user) return { ok: false, error: "Please sign in again." };
  const [{ data: prices }, { data: membership }] = await Promise.all([
    supabase
      .from("payment_settings")
      .select("membership_monthly_cents, membership_yearly_cents, teacher_monthly_cents, coach_monthly_cents, coach_yearly_cents")
      .maybeSingle(),
    supabase.from("memberships").select("status, plan").eq("user_id", user.id).maybeSingle(),
  ]);
  const current = livePlan(membership);
  if (current) {
    if (coach && current === "coach") return { ok: false, error: "You already have Cue Coach. Manage it in Settings." };
    if (coach && current === "teacher") return { ok: false, error: "Your Teacher membership already includes the Cue Coach." };
    if (coach) return { ok: false, error: "To add the Cue Coach, cancel your membership in Settings, then join the Teacher membership, which includes both." };
    if (current === "coach") return { ok: false, error: "You have Cue Coach. To switch, cancel it under Manage plan in Settings, then join." };
    return { ok: false, error: "You're already a member. Manage it in Settings." };
  }
  const amount = coach
    ? interval === "year"
      ? prices?.coach_yearly_cents
      : prices?.coach_monthly_cents
    : teacher
      ? prices?.teacher_monthly_cents
      : interval === "year"
        ? prices?.membership_yearly_cents
        : prices?.membership_monthly_cents;
  if (!amount) return { ok: false, error: interval === "year" ? "Yearly isn't offered right now." : NOT_READY_TEXT };
  const back = coach ? "/app/coach" : teacher ? "/app/settings" : "/app/membership";

  try {
    const customer = await customerFor(supabase, user);
    const session = await stripe<{ url: string }>("checkout/sessions", {
      mode: "subscription",
      customer,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: amount,
            recurring: { interval },
            product_data: coach
              ? { name: CUE_COACH_NAME, description: "Spoken-cue practice with scored feedback, up to 10 practices a day" }
              : teacher
                ? { name: "Radiant Soul Teacher Membership", description: "Live classes, the class library, Community and the Cue Coach" }
                : { name: "Unlimited Online Streaming Membership", description: "Every live class, the full video library and Community" },
          },
        },
      ],
      metadata: { user_id: user.id, kind: "membership", plan },
      subscription_data: { metadata: { user_id: user.id, plan } },
      custom_text: { submit: { message: coach ? COACH_THANKS : SCHOLARSHIP } },
      success_url: `${siteUrl()}${back}?checkout={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl()}${back}`,
    });
    return { ok: true, url: session.url };
  } catch (error) {
    console.error("startMembership failed", error instanceof Error ? error.message : error);
    return { ok: false, error: "We couldn't open checkout. Please try again in a minute." };
  }
}

/** Stripe's own page to change the card, see receipts, or cancel. */
export async function openBillingPortal(): Promise<Result> {
  if (!stripeReady()) return NOT_READY;
  const { supabase, user } = await me();
  if (!user) return { ok: false, error: "Please sign in again." };
  const [{ data: membership }, { data: settings }] = await Promise.all([
    supabase.from("memberships").select("stripe_customer_id, status").eq("user_id", user.id).maybeSingle(),
    supabase.from("payment_settings").select("stripe_portal_config").maybeSingle(),
  ]);
  if (!membership?.stripe_customer_id || !membership.status) return { ok: false, error: "There's no membership to manage yet." };
  if (settings?.stripe_portal_config) await ensureCancelSurvey(settings.stripe_portal_config);
  try {
    const portal = await stripe<{ url: string }>("billing_portal/sessions", {
      customer: membership.stripe_customer_id,
      configuration: settings?.stripe_portal_config ?? undefined,
      return_url: `${siteUrl()}/app/settings`,
    });
    return { ok: true, url: portal.url };
  } catch (error) {
    console.error("openBillingPortal failed", error instanceof Error ? error.message : error);
    return { ok: false, error: "We couldn't open the billing page. Please try again in a minute." };
  }
}
