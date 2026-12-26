"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { stripe, stripeReady } from "@/lib/stripe";
import { customerFor } from "@/lib/payments";
import { easternToday, tuitionQuote, TUITION_GIFTS, type PricingSettings } from "@/lib/pricing";
import { siteUrl } from "@/lib/site";

type Result = { ok: true } | { ok: false; error: string };
type CheckoutResult = { ok: true; url: string } | { ok: false; error: string };
const PROGRAMS = ["200HR", "300HR"] as const;
const PROGRAM_NAME: Record<string, string> = { "200HR": "Radiance 200-Hour Teacher Training", "300HR": "Embodiment 300-Hour Teacher Training" };
const SCHOLARSHIP = "Your tuition helps fund Radiant Soul scholarships. Thank you.";

async function me() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

/** Ask to join a teacher training: program, cohort and how you'd like to pay. An admin approves before payment. */
export async function requestEnrolment(input: { program: string; cohortId?: string; plan: string; note?: string }): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return { ok: false, error: "Please sign in again." };
  const program = PROGRAMS.find((p) => p === input.program);
  if (!program) return { ok: false, error: "Please pick a training." };
  const plan = (["full", "deposit", "plan"] as const).find((p) => p === input.plan);
  if (!plan) return { ok: false, error: "Please choose how you'd like to pay." };

  const [{ data: settings }, { data: profile }] = await Promise.all([
    supabase.from("payment_settings").select("*").maybeSingle(),
    supabase.from("profiles").select("id, level, program").eq("id", user.id).maybeSingle(),
  ]);
  // The database works out their price from today's offers when the request is saved.
  const t = settings ? tuitionQuote(settings as PricingSettings, program, plan, easternToday()) : null;
  if (!t) return { ok: false, error: "Enrolment for this training isn't open yet." };
  if ((plan === "deposit" && !t.deposit) || (plan === "plan" && !t.monthly)) {
    return { ok: false, error: "That payment option isn't offered for this training." };
  }
  const { data: already } = profile
    ? await supabase.from("training_enrolments").select("status").eq("user_id", profile.id).eq("training_code", program).maybeSingle()
    : { data: null };
  if (already) return { ok: false, error: already.status === "graduated" ? "You've already graduated from this training." : "You're already in this training." };
  if (input.cohortId) {
    const { data: cohort } = await supabase.from("cohorts").select("program").eq("id", input.cohortId).maybeSingle();
    if (!cohort || cohort.program !== program) return { ok: false, error: "Please pick a cohort for this training." };
  }
  const note = String(input.note ?? "").trim().slice(0, 2000) || null;
  const { error } = await supabase
    .from("enrolments")
    .insert({ user_id: user.id, program, cohort_id: input.cohortId || null, plan, note });
  if (error) {
    if (error.code === "23505") return { ok: false, error: "You've already asked to join this training." };
    console.error("requestEnrolment failed", error.code, error.message);
    return { ok: false, error: "We couldn't send your request. Please try again." };
  }
  revalidatePath("/app/enrol");
  revalidatePath("/teach/users");
  return { ok: true };
}

/**
 * Pay toward an approved enrolment: in full, the deposit (then the balance), or start the monthly plan,
 * at the price locked in when they asked. A one-time payment can carry a scholarship gift on top.
 */
export async function payEnrolment(enrolmentId: string, giftCents = 0): Promise<CheckoutResult> {
  if (!stripeReady()) return { ok: false, error: "Payments aren't set up yet. Please check back soon." };
  const { supabase, user } = await me();
  if (!user) return { ok: false, error: "Please sign in again." };
  const [{ data: e }, { data: settings }] = await Promise.all([
    supabase.from("enrolments").select("id, user_id, program, plan, status, paid_cents, total_cents").eq("id", enrolmentId).maybeSingle(),
    supabase.from("payment_settings").select("*").maybeSingle(),
  ]);
  if (!e || e.user_id !== user.id) return { ok: false, error: "We couldn't find that enrolment." };
  if (e.status === "requested") return { ok: false, error: "Your request is waiting for approval." };
  if (e.status === "declined") return { ok: false, error: "This request wasn't approved." };
  if (!TUITION_GIFTS.includes(Number(giftCents))) return { ok: false, error: "Please choose one of the gift amounts." };
  const t = settings ? tuitionQuote(settings as PricingSettings, e.program, "none", easternToday()) : null;
  if (!t) return { ok: false, error: "Enrolment for this training isn't open yet." };
  // Requests from before pricing options have no locked price: they pay the full price.
  const total = e.total_cents ?? t.full;
  const deposit = t.deposit && t.deposit < total ? t.deposit : null;
  const monthly = t.months ? Math.ceil(total / t.months) : null;

  const name = PROGRAM_NAME[e.program] ?? "Teacher training";
  let step: { kind: string; amount: number; label: string; monthly?: boolean };
  if (e.status === "approved") {
    if (e.plan === "full") step = { kind: "ytt_full", amount: total, label: "Tuition, paid in full" };
    else if (e.plan === "deposit" && deposit) step = { kind: "ytt_deposit", amount: deposit, label: "Deposit" };
    else if (e.plan === "plan" && monthly && t.months) step = { kind: "ytt_plan", amount: monthly, label: `Tuition, ${t.months} monthly payments`, monthly: true };
    else return { ok: false, error: "That payment option isn't offered right now." };
  } else {
    const owed = total - e.paid_cents;
    if (e.plan !== "deposit" || owed <= 0) return { ok: false, error: "Your tuition is paid. Thank you!" };
    step = { kind: "ytt_balance", amount: owed, label: "Tuition balance" };
  }

  const gift = step.monthly ? 0 : Number(giftCents);
  try {
    const customer = await customerFor(supabase, user);
    const metadata = { user_id: user.id, kind: step.kind, item_id: e.id, list_cents: String(step.amount) };
    const session = await stripe<{ url: string }>("checkout/sessions", {
      mode: step.monthly ? "subscription" : "payment",
      customer,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: step.amount,
            recurring: step.monthly ? { interval: "month" } : undefined,
            product_data: { name, description: step.label },
          },
        },
        ...(gift > 0
          ? [{ quantity: 1, price_data: { currency: "usd", unit_amount: gift, product_data: { name: "Scholarship gift", description: "Pay it forward" } } }]
          : []),
      ],
      metadata,
      subscription_data: step.monthly
        ? { metadata: { user_id: user.id, kind: "ytt_plan", enrolment_id: e.id, plan_months: String(t.months) } }
        : undefined,
      payment_intent_data: step.monthly ? undefined : { metadata },
      custom_text: { submit: { message: SCHOLARSHIP } },
      success_url: `${siteUrl()}/app/enrol?checkout={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl()}/app/enrol`,
    });
    return { ok: true, url: session.url };
  } catch (error) {
    console.error("payEnrolment failed", error instanceof Error ? error.message : error);
    return { ok: false, error: "We couldn't open checkout. Please try again in a minute." };
  }
}
