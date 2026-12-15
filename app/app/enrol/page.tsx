import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { fulfillCheckout } from "@/lib/payments";
import { stripeReady } from "@/lib/stripe";
import { dollars, tuition } from "@/lib/stripe-form";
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

  const [{ data: settings }, { data: cohorts }, { data: mine }] = await Promise.all([
    supabase.from("payment_settings").select("*").maybeSingle(),
    supabase.from("cohorts").select("id, name, program, starts_on").order("starts_on", { ascending: false }),
    supabase.from("enrolments").select("id, program, plan, status, paid_cents, cohort_id, created_at").eq("user_id", profile.id).order("created_at"),
  ]);
  const cohortName = new Map((cohorts ?? []).map((c) => [c.id, c.name]));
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
        const owed = t ? t.full - e.paid_cents : 0;
        return (
          <section key={e.id} className={`${card} flex flex-col gap-2`}>
            <h2 className={sectionTitle}>{PROGRAM_NAME[e.program]}</h2>
            <p className="text-sm text-ink/70">
              {e.cohort_id ? `${cohortName.get(e.cohort_id) ?? "Cohort"} · ` : ""}
              {PLAN_NAME[e.plan]}
            </p>
            {e.status === "requested" && <p>Your request is in. We&rsquo;ll be in touch soon.</p>}
            {e.status === "declined" && <p>This request wasn&rsquo;t approved. Please reach out to the school with any questions.</p>}
            {e.status === "approved" && t && (
              <>
                <p>You&rsquo;re approved! Pay to start your training.</p>
                <PayButton
                  enrolmentId={e.id}
                  label={
                    e.plan === "full"
                      ? `Pay ${dollars(t.full)}`
                      : e.plan === "deposit" && t.deposit
                        ? `Pay the ${dollars(t.deposit)} deposit`
                        : `Start ${t.months} monthly payments of ${dollars(t.monthly ?? 0)}`
                  }
                />
              </>
            )}
            {e.status === "enrolled" && (
              <>
                <p className="text-teal">You&rsquo;re enrolled. Paid so far: {dollars(e.paid_cents)}.</p>
                {e.plan === "deposit" && owed > 0 && <PayButton enrolmentId={e.id} label={`Pay the ${dollars(owed)} balance`} />}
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
              full: o.t!.full,
              deposit: o.t!.deposit,
              balance: o.t!.balance,
              months: o.t!.months,
              monthly: o.t!.monthly,
              cohorts: (cohorts ?? []).filter((c) => c.program === o.program).map((c) => ({ id: c.id, name: c.name })),
            }))}
          />
        </section>
      ) : (mine ?? []).length === 0 ? (
        <p className={card}>Enrolment opens soon. Please check back, or reach out to the school.</p>
      ) : null}
    </div>
  );
}
