import { requireAdmin } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { PeopleList } from "@/app/teach/users/PeopleList";
import { getTrainings } from "@/lib/trainings-data";
import { labelMap, trainingLabel } from "@/lib/trainings";
import { InviteForm, RequestList } from "@/app/teach/users/AccessAdmin";
import { EnrolmentRequests } from "@/app/teach/users/EnrolmentRequests";
import { SubNav } from "@/components/SubNav";
import { DemoAccounts } from "@/app/teach/users/DemoAccounts";
import { DEMO_ACCOUNTS } from "@/lib/demo-accounts";
import { hasAdminKey } from "@/lib/supabase/admin";

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const { q = "" } = await searchParams;
  const supabase = await createServerClient();
  const [{ data: people }, { data: cohorts }, { data: requests }, { data: enrolments }] = await Promise.all([
    supabase.from("profiles").select("id, email, full_name, role, level, program, cohort_id, created_at, disabled_at, is_demo, phone, email_verified_at").order("created_at"),
    supabase.from("cohorts").select("id, name, program").order("program"),
    supabase.from("access_requests").select("email, full_name, created_at, status").in("status", ["pending", "declined"]).order("created_at"),
    supabase.from("enrolments").select("id, user_id, program, cohort_id, plan, note, created_at").eq("status", "requested").order("created_at"),
  ]);
  const trainings = await getTrainings();
  const personFor = new Map((people ?? []).map((p) => [p.id, p]));
  const cohortFor = new Map((cohorts ?? []).map((c) => [c.id, c.name]));
  const PLAN: Record<string, string> = { full: "Pay in full", deposit: "Deposit, then balance", plan: "Monthly plan" };
  const enrolmentRequests = (enrolments ?? []).map((e) => ({
    id: e.id,
    who: personFor.get(e.user_id)?.full_name || personFor.get(e.user_id)?.email || "Someone",
    email: personFor.get(e.user_id)?.email ?? null,
    training: trainingLabel(trainings, e.program),
    cohort: e.cohort_id ? (cohortFor.get(e.cohort_id) ?? null) : null,
    plan: PLAN[e.plan] ?? e.plan,
    note: e.note,
    when: new Date(e.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
  }));
  const waiting = (requests ?? []).filter((r) => r.status === "pending");
  const declined = (requests ?? []).filter((r) => r.status === "declined");

  const demos = (people ?? []).filter((p) => p.is_demo);
  const rows = [...(people ?? []).filter((p) => !p.is_demo)]
    .sort((a, b) => (a.full_name || a.email || "").localeCompare(b.full_name || b.email || ""))
    .map((p) => ({ ...p, cohortName: p.cohort_id ? (cohortFor.get(p.cohort_id) ?? null) : null }));
  const attention = enrolmentRequests.length + waiting.length;

  return (
    <div className="flex flex-col gap-6">
      <SubNav
        label="People"
        items={[
          { href: "/teach/users", label: "People" },
          { href: "/teach/payments", label: "Payments" },
          { href: "/teach/roles", label: "Roles" },
        ]}
        current="/teach/users"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-medium text-brand">People</h1>
        <InviteForm />
      </div>

      {attention > 0 && (
        <section aria-labelledby="attention-heading" className="flex flex-col gap-4 rounded-2xl bg-sand-light p-4">
          <h2 id="attention-heading" className="text-lg font-medium">
            Needs your attention ({attention})
          </h2>
          {enrolmentRequests.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="font-medium">Teacher training requests</h3>
              <p className="text-sm text-ink/70">Approve, and they can pay. Paying makes them a trainee in the cohort they picked.</p>
              <EnrolmentRequests requests={enrolmentRequests} />
            </div>
          )}
          {waiting.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="font-medium">New sign-ups waiting for approval</h3>
              <p className="text-sm text-ink/70">They get no email until you approve them.</p>
              <RequestList requests={waiting} />
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="everyone-heading" className="flex flex-col gap-3">
        <h2 id="everyone-heading" className="text-lg font-medium">
          Everyone
        </h2>
        <PeopleList people={rows} initialQuery={q} programNames={labelMap(trainings, true)} />
        {declined.length > 0 && (
          <details>
            <summary className="cursor-pointer text-sm text-brand">Declined sign-ups ({declined.length})</summary>
            <div className="mt-2">
              <RequestList requests={declined} />
            </div>
          </details>
        )}
      </section>

      <DemoAccounts
        demos={demos.map((d) => ({
          id: d.id,
          name: d.full_name || d.email || "Demo",
          detail: [d.level === "free" ? "Free" : d.level === "member" ? "Member" : "Trainee", d.program].filter(Boolean).join(" · "),
        }))}
        missing={DEMO_ACCOUNTS.filter((a) => !demos.some((d) => d.email === a.email)).length}
        ready={hasAdminKey()}
      />
    </div>
  );
}
