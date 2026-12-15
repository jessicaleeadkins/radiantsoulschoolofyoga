import { requireAdmin } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { stripeReady, stripeTestMode } from "@/lib/stripe";
import { dollars } from "@/lib/stripe-form";
import { SubNav } from "@/components/SubNav";
import { PricesForm, SetupButton } from "./PaymentsForms";
import { card, muted, pageTitle, sectionTitle } from "@/components/ui";

const PEOPLE_PAGES = [
  { href: "/teach/users", label: "People" },
  { href: "/teach/payments", label: "Payments" },
];

/** Prices, the Stripe connection, and what's been raised for the scholarship. */
export default async function PaymentsPage() {
  await requireAdmin();
  const supabase = await createServerClient();
  const [{ data: settings }, { data: totals }, { data: recent }] = await Promise.all([
    supabase.from("payment_settings").select("*").maybeSingle(),
    supabase.rpc("payment_totals"),
    supabase.from("purchases").select("id, kind, amount_cents, created_at, user_id").order("created_at", { ascending: false }).limit(10),
  ]);
  const total = Array.isArray(totals) ? totals[0] : totals;
  const ready = stripeReady();
  const connected = Boolean(settings?.stripe_webhook_id && settings?.stripe_portal_config);
  const toDollars = (c: number | null | undefined) => (c ? String(c / 100) : "");

  return (
    <div className="flex flex-col gap-6">
      <SubNav label="People" items={PEOPLE_PAGES} current="/teach/payments" />
      <h1 className={pageTitle}>Payments</h1>

      <section className={`${card} flex flex-col gap-1`}>
        <h2 className={sectionTitle}>Scholarship fund</h2>
        <p className="text-3xl font-medium text-teal">{dollars(Number(total?.scholarship_cents ?? 0))}</p>
        <p className={muted}>
          Raised from {Number(total?.purchase_count ?? 0)} payments
          {Number(total?.extra_cents ?? 0) > 0 ? `, including ${dollars(Number(total?.extra_cents))} paid forward above the price` : ""}.
        </p>
        {(recent ?? []).length > 0 && (
          <ul className="mt-2 flex flex-col gap-1 text-sm text-ink/70">
            {(recent ?? []).map((p) => (
              <li key={p.id}>
                {new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {p.kind.replace("_", " ")} ·{" "}
                {dollars(p.amount_cents)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className={sectionTitle}>Stripe</h2>
        {!ready ? (
          <p className={muted}>Not connected. Add your Stripe secret key in Vercel as STRIPE_SECRET_KEY, then come back here.</p>
        ) : (
          <>
            <p>
              Connected{stripeTestMode() ? " in test mode: no real charges. Use card 4242 4242 4242 4242 with any future date to try it." : " for real payments."}
            </p>
            {connected ? (
              <p className={muted}>Updates from Stripe and the members&rsquo; billing page are set up.</p>
            ) : (
              <SetupButton />
            )}
          </>
        )}
      </section>

      <section className={`${card} flex flex-col gap-3`}>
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
