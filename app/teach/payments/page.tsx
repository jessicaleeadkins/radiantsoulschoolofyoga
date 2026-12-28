import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { stripeKeyProblem, stripeReady, stripeTestMode } from "@/lib/stripe";
import { dollars } from "@/lib/stripe-form";
import { activeSpecial, easternToday, tuitionQuote, type PricingSettings } from "@/lib/pricing";
import { loadCancellations } from "@/lib/cancellations";
import { PURCHASE_LABEL } from "@/lib/people";
import { SubNav } from "@/components/SubNav";
import { Icon } from "@/components/Icon";
import { PricesForm, SetupButton } from "./PaymentsForms";
import { card, muted, pageTitle, sectionTitle } from "@/components/ui";

const PEOPLE_PAGES = [
  { href: "/teach/users", label: "People" },
  { href: "/teach/payments", label: "Payments" },
  { href: "/teach/roles", label: "Roles" },
];

function Step({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${done ? "bg-teal text-white" : "border-2 border-sand"}`}
      >
        {done && <Icon name="check" className="h-4 w-4" />}
      </span>
      <span className="flex-1">
        <span className="sr-only">{done ? "Done: " : "To do: "}</span>
        {children}
      </span>
    </li>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className={`${card} flex flex-col gap-1`}>
      <span className="text-sm text-ink/60">{label}</span>
      <span className="text-2xl font-medium text-brand">{value}</span>
      {hint && <span className="text-xs text-ink/60">{hint}</span>}
    </div>
  );
}

/** Getting paid: setup steps, what's come in, and prices. */
export default async function PaymentsPage() {
  await requireAdmin();
  const supabase = await createServerClient();
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(5, 0, 0, 0);

  const [{ data: settings }, { data: totals }, { data: recent }, { data: members }, { data: thisMonth }, { data: people }, left] = await Promise.all([
    supabase.from("payment_settings").select("*").maybeSingle(),
    supabase.rpc("payment_totals"),
    supabase.from("purchases").select("id, kind, amount_cents, created_at, user_id").order("created_at", { ascending: false }).limit(15),
    supabase.from("memberships").select("user_id, plan").in("status", ["active", "trialing", "past_due"]),
    supabase.from("purchases").select("amount_cents").gte("created_at", monthStart.toISOString()),
    supabase.from("profiles").select("id, full_name, email"),
    stripeReady() ? loadCancellations() : Promise.resolve([]),
  ]);
  const total = Array.isArray(totals) ? totals[0] : totals;
  const nameFor = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email || "Someone"]));
  const ready = stripeReady();
  // Set up in the mode the key is in now: after switching to live, Stripe needs connecting again there.
  const connected = Boolean(settings?.stripe_webhook_id && settings?.stripe_portal_config && settings?.stripe_mode === (stripeTestMode() ? "test" : "live"));
  const tuitionSet = Boolean(settings?.ytt200_full_cents || settings?.ytt300_full_cents);
  const monthTotal = (thisMonth ?? []).reduce((sum, p) => sum + p.amount_cents, 0);
  const toDollars = (c: number | null | undefined) => (c ? String(c / 100) : "");
  const today = easternToday();
  const pricing = settings as PricingSettings | null;
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const previews: Record<string, string> = {};
  for (const p of ["200", "300"] as const) {
    const plans = pricing
      ? ([
          ["full", "Pay in full"],
          ["deposit", "Deposit"],
          ["plan", "Monthly"],
        ] as const)
      : [];
    const lines: string[] = [];
    for (const [plan, label] of plans) {
      const q = tuitionQuote(pricing!, `${p}HR`, plan, today);
      if (!q) break;
      if (plan === "full") lines.push(`${label}: ${dollars(q.total)}${q.discounts.length ? ` (${q.discounts.map((d) => d.label.toLowerCase()).join(" + ")})` : ""}`);
      if (plan === "deposit" && q.deposit) lines.push(`Deposit ${dollars(q.deposit)}, then ${dollars(q.balance ?? 0)}`);
      if (plan === "plan" && q.monthly) lines.push(`${q.months} payments of ${dollars(q.monthly)}`);
    }
    previews[p] = lines.length ? `Students asking today see: ${lines.join(" · ")}` : "Enrolment is closed until you set a full price.";
  }
  const running: string[] = [];
  for (const p of ["200", "300"] as const) {
    const until = pricing?.[`ytt${p}_early_until`];
    if (pricing?.[`ytt${p}_early_on`] && pricing[`ytt${p}_early_off_cents`] && (!until || today <= until)) {
      running.push(`${p}HR early bird, ${dollars(pricing[`ytt${p}_early_off_cents`]!)} off${until ? ` through ${day(until)}` : ""}`);
    }
  }
  const sp = pricing ? activeSpecial(pricing, today) : null;
  if (sp && pricing) {
    const where = [pricing.special_tuition && "tuition", pricing.special_classes && "classes"].filter(Boolean).join(" and ");
    running.push(`${sp.name}, ${sp.percent}% off ${where}${sp.until ? ` through ${day(sp.until)}` : ""}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <SubNav label="People" items={PEOPLE_PAGES} current="/teach/payments" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={pageTitle}>Payments</h1>
        {ready && (
          <span className={`rounded-full px-3 py-1 text-sm font-medium ${stripeTestMode() ? "bg-sand-light text-ink/80" : "bg-teal text-white"}`}>
            {stripeTestMode() ? "Test mode: no real charges" : "Live: real payments"}
          </span>
        )}
      </div>

      {!(ready && connected && tuitionSet) && (
        <section className={`${card} flex flex-col gap-3`}>
          <h2 className={sectionTitle}>Finish setting up</h2>
          <ol className="flex flex-col gap-3">
            <Step done={ready}>
              Connect your Stripe account.
              {!ready && <span role="alert" className="block text-sm text-red-800">{stripeKeyProblem()}</span>}
            </Step>
            <Step done={connected}>
              Let Stripe tell the app about payments and cancellations.
              {ready && !connected && <SetupButton />}
            </Step>
            <Step done={tuitionSet}>
              Set your teacher training tuition below.
              {!tuitionSet && <span className={`block text-sm ${muted}`}>Enrolment stays closed until a full price is set.</span>}
            </Step>
          </ol>
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Scholarship fund" value={dollars(Number(total?.scholarship_cents ?? 0))} hint={`From ${Number(total?.purchase_count ?? 0)} payments`} />
        <Tile label="This month" value={dollars(monthTotal)} />
        <Tile label="Members" value={String((members ?? []).filter((m) => m.plan !== "coach").length)} hint="Active memberships" />
        <Tile label="Cue Coach" value={String((members ?? []).filter((m) => m.plan === "coach").length)} hint="Active Cue Coach plans" />
      </section>
      {Number(total?.extra_cents ?? 0) > 0 && (
        <p className={muted}>{dollars(Number(total?.extra_cents))} of that was paid forward above the price. Thank you, community!</p>
      )}

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className={sectionTitle}>Recent payments</h2>
        {(recent ?? []).length === 0 ? (
          <p className={muted}>No payments yet. They&rsquo;ll show up here as they come in.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-sand-light">
            {(recent ?? []).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  {p.user_id ? (
                    <Link href={`/teach/users/${p.user_id}/manage`} className="block truncate font-medium text-brand underline-offset-4 hover:underline">
                      {nameFor.get(p.user_id) ?? "Someone"}
                    </Link>
                  ) : (
                    <span className="block font-medium">Someone</span>
                  )}
                  <span className="text-sm text-ink/60">
                    {PURCHASE_LABEL[p.kind] ?? p.kind} ·{" "}
                    {new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })}
                  </span>
                </span>
                <span className="shrink-0 font-medium">{dollars(p.amount_cents)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className={sectionTitle}>Why members cancel</h2>
        {left === null ? (
          <p className={muted}>We couldn&rsquo;t reach Stripe just now. Please try again in a minute.</p>
        ) : left.length === 0 ? (
          <p className={muted}>No cancellations. When someone cancels, Stripe asks them why, and their answer shows here. They can skip it.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-sand-light">
            {left.slice(0, 25).map((c) => (
              <li key={c.id} className="flex flex-col gap-1 py-2">
                <span className="font-medium">{c.reason}</span>
                {c.comment && <span className="break-words">&ldquo;{c.comment}&rdquo;</span>}
                <span className="text-sm text-ink/60">
                  <Link href={`/teach/users/${c.userId}/manage`} className="font-medium text-brand underline-offset-4 hover:underline">
                    {nameFor.get(c.userId) ?? "Someone"}
                  </Link>{" "}
                  · {c.plan}
                  {c.at && ` · ${new Date(c.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" })}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={sectionTitle}>Prices</h2>
        <p className={`${card} text-sm`}>
          <span className="font-medium text-brand">Offers running now: </span>
          {running.length ? running.join(" · ") : "none. Turn on an early bird or special below."}
        </p>
        <PricesForm
          previews={previews}
          initial={{
            membershipMonthly: toDollars(settings?.membership_monthly_cents),
            membershipYearly: toDollars(settings?.membership_yearly_cents),
            teacherMonthly: toDollars(settings?.teacher_monthly_cents),
            coachMonthly: toDollars(settings?.coach_monthly_cents),
            coachYearly: toDollars(settings?.coach_yearly_cents),
            memberYttPercent: settings?.member_ytt_percent ? String(settings.member_ytt_percent) : "",
            freeClassesPerMonth: settings?.free_classes_per_month == null ? "" : String(settings.free_classes_per_month),
            classPrice: toDollars(settings?.class_cents),
            workshopPrice: toDollars(settings?.workshop_cents),
            videoPrice: toDollars(settings?.video_cents),
            rentalPrice: toDollars(settings?.video_rental_cents),
            ytt200Full: toDollars(settings?.ytt200_full_cents),
            ytt200Deposit: toDollars(settings?.ytt200_deposit_cents),
            ytt200Months: settings?.ytt200_plan_months ? String(settings.ytt200_plan_months) : "",
            ytt300Full: toDollars(settings?.ytt300_full_cents),
            ytt300Deposit: toDollars(settings?.ytt300_deposit_cents),
            ytt300Months: settings?.ytt300_plan_months ? String(settings.ytt300_plan_months) : "",
            ytt200PifOff: toDollars(settings?.ytt200_pif_off_cents),
            ytt300PifOff: toDollars(settings?.ytt300_pif_off_cents),
            ytt200EarlyOn: settings?.ytt200_early_on ? "on" : "",
            ytt200EarlyOff: toDollars(settings?.ytt200_early_off_cents),
            ytt200EarlyUntil: settings?.ytt200_early_until ?? "",
            ytt300EarlyOn: settings?.ytt300_early_on ? "on" : "",
            ytt300EarlyOff: toDollars(settings?.ytt300_early_off_cents),
            ytt300EarlyUntil: settings?.ytt300_early_until ?? "",
            specialOn: settings?.special_on ? "on" : "",
            specialName: settings?.special_name ?? "",
            specialPercent: settings?.special_percent ? String(settings.special_percent) : "",
            specialUntil: settings?.special_until ?? "",
            specialTuition: settings?.special_tuition === false ? "" : "on",
            specialClasses: settings?.special_classes === false ? "" : "on",
          }}
        />
      </section>
    </div>
  );
}
