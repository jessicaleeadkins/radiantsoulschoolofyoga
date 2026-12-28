"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { ONLY_ADMINS, whoAmI } from "@/lib/staff";
import { CANCEL_FEATURE, ensureCancelSurvey } from "@/lib/cancellations";
import { cents } from "@/lib/stripe-form";
import { stripe, stripeReady, stripeTestMode } from "@/lib/stripe";
import { PRODUCTION_URL, siteUrl } from "@/lib/site";

type Result = { ok: true } | { ok: false; error: string };

async function adminClient() {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  return { supabase, admin: me?.role === "admin" };
}

function months(typed: unknown): number | null {
  const n = Number(String(typed ?? "").trim());
  return Number.isInteger(n) && n >= 2 && n <= 24 ? n : null;
}

function day(typed: unknown): string | null {
  const t = String(typed ?? "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t)) ? t : null;
}

const isOn = (v: unknown) => v === "on" || v === "true" || v === true;

/**
 * Prices, typed in dollars. An empty price means "not offered yet". Offers (early bird, special)
 * keep their amounts when switched off, so they can be turned back on.
 */
export async function savePrices(input: Record<string, unknown>): Promise<Result> {
  const { supabase, admin } = await adminClient();
  if (!admin) return { ok: false, error: ONLY_ADMINS };
  const c = (k: string) => cents(String(input[k] ?? ""));
  const monthly = c("membershipMonthly");
  if (!monthly) return { ok: false, error: "Please set the monthly membership price." };
  const classPrice = c("classPrice");
  const workshopPrice = c("workshopPrice");
  if (classPrice === null || workshopPrice === null) return { ok: false, error: "Please set the class and workshop prices." };
  for (const p of ["200", "300"] as const) {
    const full = c(`ytt${p}Full`);
    const deposit = c(`ytt${p}Deposit`);
    if (full && deposit && deposit >= full) return { ok: false, error: `The ${p}HR deposit should be less than the full price.` };
    if (isOn(input[`ytt${p}EarlyOn`]) && (!c(`ytt${p}EarlyOff`) || !day(input[`ytt${p}EarlyUntil`]))) {
      return { ok: false, error: `Please set the ${p}HR early bird's amount off and last day.` };
    }
    if (full && (c(`ytt${p}EarlyOff`) ?? 0) + (c(`ytt${p}PifOff`) ?? 0) >= full) {
      return { ok: false, error: `The ${p}HR discounts should be less than the full price.` };
    }
  }
  const percentTyped = Number(String(input.specialPercent ?? "").trim());
  const percent = Number.isInteger(percentTyped) && percentTyped >= 1 && percentTyped <= 90 ? percentTyped : null;
  const specialOn = isOn(input.specialOn);
  const specialTuition = isOn(input.specialTuition);
  const specialClasses = isOn(input.specialClasses);
  if (specialOn && !percent) return { ok: false, error: "Please set the special's percent off, from 1 to 90." };
  if (specialOn && !specialTuition && !specialClasses) return { ok: false, error: "Please choose what the special applies to." };
  const memberTyped = String(input.memberYttPercent ?? "").trim();
  const memberPercent = memberTyped ? Number(memberTyped) : null;
  if (memberPercent !== null && !(Number.isInteger(memberPercent) && memberPercent >= 1 && memberPercent <= 50)) {
    return { ok: false, error: "Please set the members' tuition discount from 1 to 50 percent, or leave it empty." };
  }
  const freeTyped = String(input.freeClassesPerMonth ?? "").trim();
  const freeClasses = freeTyped ? Number(freeTyped) : null;
  if (freeClasses !== null && !(Number.isInteger(freeClasses) && freeClasses >= 0 && freeClasses <= 100)) {
    return { ok: false, error: "Please set the free classes a month from 0 to 100, or leave it empty for no limit." };
  }
  const { error } = await supabase
    .from("payment_settings")
    .update({
      membership_monthly_cents: monthly,
      free_classes_per_month: freeClasses,
      membership_yearly_cents: c("membershipYearly"),
      teacher_monthly_cents: c("teacherMonthly"),
      // Cue Coach by Radiant Soul: empty hides joining.
      ...(input.coachMonthly !== undefined ? { coach_monthly_cents: c("coachMonthly") } : {}),
      ...(input.coachYearly !== undefined ? { coach_yearly_cents: c("coachYearly") } : {}),
      member_ytt_percent: memberPercent,
      class_cents: classPrice,
      workshop_cents: workshopPrice,
      ...(c("videoPrice") !== null ? { video_cents: c("videoPrice")! } : {}),
      ...(c("rentalPrice") !== null ? { video_rental_cents: c("rentalPrice")! } : {}),
      ytt200_full_cents: c("ytt200Full"),
      ytt200_deposit_cents: c("ytt200Deposit"),
      ytt200_plan_months: months(input.ytt200Months),
      ytt300_full_cents: c("ytt300Full"),
      ytt300_deposit_cents: c("ytt300Deposit"),
      ytt300_plan_months: months(input.ytt300Months),
      ytt200_pif_off_cents: c("ytt200PifOff"),
      ytt300_pif_off_cents: c("ytt300PifOff"),
      ytt200_early_on: isOn(input.ytt200EarlyOn),
      ytt200_early_off_cents: c("ytt200EarlyOff"),
      ytt200_early_until: day(input.ytt200EarlyUntil),
      ytt300_early_on: isOn(input.ytt300EarlyOn),
      ytt300_early_off_cents: c("ytt300EarlyOff"),
      ytt300_early_until: day(input.ytt300EarlyUntil),
      special_on: specialOn,
      special_name: String(input.specialName ?? "").trim().slice(0, 60) || null,
      special_percent: percent,
      special_until: day(input.specialUntil),
      special_tuition: specialTuition,
      special_classes: specialClasses,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true);
  if (error) {
    console.error("savePrices failed", error.code, error.message);
    return { ok: false, error: "We couldn't save the prices. Please try again." };
  }
  revalidatePath("/teach/payments");
  return { ok: true };
}

const EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
];

/** Point Stripe's updates at this site and set up the page where members manage their plan. Safe to run again. */
export async function finishStripeSetup(): Promise<Result> {
  const { supabase, admin } = await adminClient();
  if (!admin) return { ok: false, error: ONLY_ADMINS };
  if (!stripeReady()) return { ok: false, error: "Add your Stripe key in Vercel first." };
  const { data: settings } = await supabase.from("payment_settings").select("stripe_webhook_id, stripe_portal_config").maybeSingle();
  // Saved ones may belong to the other mode (test vs live): keep them only if this key can see them.
  const exists = async (path: string, id: string | null | undefined) => {
    if (!id) return false;
    try {
      await stripe(`${path}/${id}`, {}, "GET");
      return true;
    } catch {
      return false;
    }
  };
  try {
    const mode = stripeTestMode() ? "test" : "live";
    const update: { stripe_webhook_id?: string; stripe_portal_config?: string; stripe_mode: string } = { stripe_mode: mode };
    if (!(await exists("webhook_endpoints", settings?.stripe_webhook_id))) {
      const hook = await stripe<{ id: string }>("webhook_endpoints", {
        url: `${PRODUCTION_URL}/api/stripe/webhook`,
        enabled_events: EVENTS,
        description: "Radiant Soul app",
      });
      update.stripe_webhook_id = hook.id;
    }
    if (!(await exists("billing_portal/configurations", settings?.stripe_portal_config))) {
      const portal = await stripe<{ id: string }>("billing_portal/configurations", {
        business_profile: { headline: "Manage your Radiant Soul membership" },
        features: {
          customer_update: { enabled: true, allowed_updates: ["email", "address"] },
          invoice_history: { enabled: true },
          payment_method_update: { enabled: true },
          subscription_cancel: CANCEL_FEATURE,
        },
        default_return_url: `${siteUrl()}/app/settings`,
      });
      update.stripe_portal_config = portal.id;
    } else {
      await ensureCancelSurvey(settings!.stripe_portal_config!);
    }
    const { error } = await supabase.from("payment_settings").update(update).eq("id", true);
    if (error) throw new Error(error.message);
  } catch (error) {
    console.error("finishStripeSetup failed", error instanceof Error ? error.message : error);
    return { ok: false, error: `Stripe setup didn't finish: ${error instanceof Error ? error.message : "please try again"}.` };
  }
  revalidatePath("/teach/payments");
  return { ok: true };
}
