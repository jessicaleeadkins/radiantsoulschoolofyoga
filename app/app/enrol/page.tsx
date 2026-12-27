import { includesMembership, livePlan } from "@/lib/cue-coach";
import { isGraduate } from "@/lib/levels";
import Link from "next/link";
import { InterestButton } from "@/components/InterestButton";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { fulfillCheckout } from "@/lib/payments";
import { stripeReady } from "@/lib/stripe";
import { dollars, tuition } from "@/lib/stripe-form";
import { easternToday, tuitionQuote, type PricingSettings } from "@/lib/pricing";
import { EnrolForm, PayButton } from "./EnrolForms";
import { card, muted, pageTitle, sectionTitle } from "@/components/ui";

const PROGRAM_NAME: Record<string, string> = { "200HR": "Radiance (200HR)", "300HR": "Embodiment (300HR)" };
const PLAN_NAME: Record<string, string> = { full: "Pay in full", deposit: "Deposit, then the balance", plan: "Monthly payment plan" };

/** Join a teacher training: ask, wait for approval, then pay. */
export default async function EnrolPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const { checkout } = await searchParams;
  const profile = await requireProfile();
  const supabase = await createServerClient();

  let paid = false;
  if (checkout && /^cs_[A-Za-z0-9_]+$/.test(checkout) && stripeReady()) {
    try {
      const done = await fulfillCheckout(checkout);
      paid = done.paid && done.userId === profile.id;
    } catch (error) {
      console.error("enrol: checkout return failed", error instanceof Error ? error.message : error);
    }
  }

  const [{ data: settings }, { data: cohorts }, { data: mine }, { data: membership }] = await Promise.all([
    supabase.from("payment_settings").select("*").maybeSingle(),
    supabase.from("cohorts").select("id, name, program, starts_on").order("starts_on", { ascending: false }),
    supabase.from("enrolments").select("id, program, plan, status, paid_cents, total_cents, discount_note, cohort_id, created_at").eq("user_id", profile.id).order("created_at"),
    supabase.from("memberships").select("status, plan").eq("user_id", profile.id).maybeSingle(),
  ]);
  const { data: interest } = await supabase.from("ytt_interest").select("program").eq("user_id", profile.id).maybeSingle();
  // Members get the members' tuition discount, when one is set.
  const member = includesMembership(livePlan(membership));
  const cohortName = new Map((cohorts ?? []).map((c) => [c.id, c.name]));
  const today = easternToday();
  const pricing = settings as PricingSettings | null;
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric" });
  /** The ways to pay a training today, with any savings spelled out. */
  function plansFor(program: string) {
    if (!pricing) return [];
    const out: { value: string; label: string; was: number | null; note: string | null }[] = [];
    for (const plan of ["full", "deposit", "plan"] as const) {
      const q = tuitionQuote(pricing, program, plan, today, member);
      if (!q) continue;
      const saved = q.full - q.total;
      const note = q.discounts.length
        ? `${q.discounts.map((d) => (d.until ? `${d.label} (ends ${day(d.until)})` : d.label)).join(" + ")}: you save ${dollars(saved)}`
        : null;
      if (plan === "full") out.push({ value: "full", label: `Pay in full · ${dollars(q.total)}`, was: saved > 0 ? q.full : null, note });
      if (plan === "deposit" && q.deposit && q.balance)
        out.push({ value: "deposit", label: `Deposit ${dollars(q.deposit)} now, then ${dollars(q.balance)} later`, was: null, note });
      if (plan === "plan" && q.months && q.monthly)
        out.push({ value: "plan", label: `${q.months} monthly payments of ${dollars(q.monthly)}`, was: null, note });
    }
    return out;
  }
  const open = (["200HR", "300HR"] as const)
    .map((p) => ({ program: p, t: settings ? tuition(settings, p) : null }))
    .filter((o) => o.t && !(mine ?? []).some((e) => e.program === o.program && e.status !== "declined"));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className={pageTitle}>Teacher training</h1>
        <p className={muted}>Ask to join a cohort. We&rsquo;ll review your request, then you can pay and your training opens.</p>
      </div>
      {paid && (
        <p role="status" className="rounded-xl bg-sand-light p-4 text-teal">
          Thank you! Your payment went through and you&rsquo;re enrolled.{" "}
          <Link href="/app/training" className="font-medium underline underline-offset-4">
            Go to your training
          </Link>
        </p>
      )}

      {(mine ?? []).map((e) => {
        const t = settings ? tuition(settings, e.program) : null;
        // The price they locked in when they asked (older requests pay the full price).
        const total = e.total_cents ?? t?.full ?? 0;
        const deposit = t?.deposit && t.deposit < total ? t.deposit : null;
        const monthly = t?.months ? Math.ceil(total / t.months) : null;
        const owed = total - e.paid_cents;
        return (
          <section key={e.id} className={`${card} flex flex-col gap-2`}>
            <h2 className={sectionTitle}>{PROGRAM_NAME[e.program]}</h2>
            <p className="text-sm text-ink/70">
              {e.cohort_id ? `${cohortName.get(e.cohort_id) ?? "Cohort"} · ` : ""}
              {PLAN_NAME[e.plan]}
              {t && ` · Tuition ${dollars(total)}`}
              {e.discount_note && ` (${e.discount_note})`}
            </p>
            {e.status === "requested" && <p>Your request is in. We&rsquo;ll be in touch soon.</p>}
            {e.status === "declined" && <p>This request wasn&rsquo;t approved. Please reach out to the school with any questions.</p>}
            {e.status === "approved" && t && (
              <>
                <p>You&rsquo;re approved! Pay to start your training.</p>
                <PayButton
                  enrolmentId={e.id}
                  gifts={e.plan !== "plan"}
                  amount={e.plan === "full" ? total : (deposit ?? undefined)}
                  label={
                    e.plan === "full"
                      ? `Pay ${dollars(total)}`
                      : e.plan === "deposit" && deposit
                        ? `Pay the ${dollars(deposit)} deposit`
                        : `Start ${t.months} monthly payments of ${dollars(monthly ?? 0)}`
                  }
                />
              </>
            )}
            {e.status === "enrolled" && (
              <>
                <p className="text-teal">You&rsquo;re enrolled. Paid so far: {dollars(e.paid_cents)}.</p>
                {e.plan === "deposit" && owed > 0 && <PayButton enrolmentId={e.id} gifts amount={owed} label={`Pay the ${dollars(owed)} balance`} />}
                {e.plan === "plan" && owed > 0 && <p className={muted}>Your monthly payments continue automatically.</p>}
              </>
            )}
          </section>
        );
      })}

      {open.length > 0 ? (
        <section className={`${card} flex flex-col gap-3`}>
          <h2 className={sectionTitle}>Ask to join</h2>
          <EnrolForm
            options={open.map((o) => ({
              program: o.program,
              name: PROGRAM_NAME[o.program],
              plans: plansFor(o.program),
              cohorts: (cohorts ?? []).filter((c) => c.program === o.program).map((c) => ({ id: c.id, name: c.name })),
            }))}
          />
        </section>
      ) : (mine ?? []).length === 0 ? (
        <p className={card}>Enrolment opens soon. Please check back, or reach out to the school.</p>
      ) : null}

      {profile.level !== "trainee" && (
        <section className={`${card} flex flex-col gap-3`} aria-labelledby="curious">
          <h2 id="curious" className={sectionTitle}>
            Not ready to ask yet?
          </h2>
          <p>
            A teacher will reach out to answer your questions and invite you to the next info session. Scholarships are available, funded by every
            class and membership.
          </p>
          <InterestButton program={isGraduate(profile) ? "300HR" : "200HR"} already={Boolean(interest)} />
        </section>
      )}
    </div>
  );
}
