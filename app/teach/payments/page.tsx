import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { stripeReady, stripeTestMode } from "@/lib/stripe";
import { dollars } from "@/lib/stripe-form";
import { PURCHASE_LABEL } from "@/lib/people";
import { SubNav } from "@/components/SubNav";
import { Icon } from "@/components/Icon";
import { PricesForm, SetupButton } from "./PaymentsForms";
import { card, muted, pageTitle, sectionTitle } from "@/components/ui";

const PEOPLE_PAGES = [
  { href: "/teach/users", label: "People" },
  { href: "/teach/payments", label: "Payments" },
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

  const [{ data: settings }, { data: totals }, { data: recent }, { data: members }, { data: thisMonth }, { data: people }] = await Promise.all([
    supabase.from("payment_settings").select("*").maybeSingle(),
    supabase.rpc("payment_totals"),
    supabase.from("purchases").select("id, kind, amount_cents, created_at, user_id").order("created_at", { ascending: false }).limit(15),
    supabase.from("memberships").select("user_id").in("status", ["active", "trialing", "past_due"]),
    supabase.from("purchases").select("amount_cents").gte("created_at", monthStart.toISOString()),
    supabase.from("profiles").select("id, full_name, email"),
  ]);
  const total = Array.isArray(totals) ? totals[0] : totals;
  const nameFor = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email || "Someone"]));
  const ready = stripeReady();
  const connected = Boolean(settings?.stripe_webhook_id && settings?.stripe_portal_config);
  const tuitionSet = Boolean(settings?.ytt200_full_cents || settings?.ytt300_full_cents);
  const monthTotal = (thisMonth ?? []).reduce((sum, p) => sum + p.amount_cents, 0);
  const toDollars = (c: number | null | undefined) => (c ? String(c / 100) : "");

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
              {!ready && <span className={`block text-sm ${muted}`}>Add STRIPE_SECRET_KEY and STRIPE_SYNC_SECRET in Vercel.</span>}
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

      <section className="grid gap-3 sm:grid-cols-3">
        <Tile label="Scholarship fund" value={dollars(Number(total?.scholarship_cents ?? 0))} hint={`From ${Number(total?.purchase_count ?? 0)} payments`} />
        <Tile label="This month" value={dollars(monthTotal)} />
        <Tile label="Members" value={String((members ?? []).length)} hint="Active memberships" />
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

      <section className="flex flex-col gap-3">
        <h2 className={sectionTitle}>Prices</h2>
        <PricesForm
          initial={{
            membershipMonthly: toDollars(settings?.membership_monthly_cents),
            membershipYearly: toDollars(settings?.membership_yearly_cents),
            classPrice: toDollars(settings?.class_cents),
            workshopPrice: toDollars(settings?.workshop_cents),
            ytt200Full: toDollars(settings?.ytt200_full_cents),
            ytt200Deposit: toDollars(settings?.ytt200_deposit_cents),
            ytt200Months: settings?.ytt200_plan_months ? String(settings.ytt200_plan_months) : "",
            ytt300Full: toDollars(settings?.ytt300_full_cents),
            ytt300Deposit: toDollars(settings?.ytt300_deposit_cents),
            ytt300Months: settings?.ytt300_plan_months ? String(settings.ytt300_plan_months) : "",
          }}
        />
      </section>
    </div>
  );
}
