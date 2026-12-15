import { requireAdmin } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { UserRow } from "@/app/teach/users/UserRow";
import { InviteForm, RequestList } from "@/app/teach/users/AccessAdmin";
import { field } from "@/components/ui";
import { SubNav } from "@/components/SubNav";

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireAdmin();
  const { q = "" } = await searchParams;
  const supabase = await createServerClient();
  const [{ data: people }, { data: cohorts }, { data: requests }] = await Promise.all([
    supabase.from("profiles").select("id, email, full_name, role, level, program, cohort_id, created_at, disabled_at").order("created_at"),
    supabase.from("cohorts").select("id, name, program").order("program"),
    supabase.from("access_requests").select("email, full_name, created_at, status").in("status", ["pending", "declined"]).order("created_at"),
  ]);
  const waiting = (requests ?? []).filter((r) => r.status === "pending");
  const declined = (requests ?? []).filter((r) => r.status === "declined");

  const needle = q.trim().toLowerCase();
  const shown = (people ?? []).filter(
    (p) => !needle || (p.email ?? "").toLowerCase().includes(needle) || (p.full_name ?? "").toLowerCase().includes(needle),
  );

  return (
    <div className="flex flex-col gap-6">
      <SubNav
        label="People"
        items={[
          { href: "/teach/users", label: "People" },
          { href: "/teach/payments", label: "Payments" },
        ]}
        current="/teach/users"
      />
      <h1 className="text-2xl font-medium text-brand">People</h1>

      <section aria-labelledby="waiting-heading" className="flex flex-col gap-3">
        <h2 id="waiting-heading" className="text-lg font-medium">
          Waiting for approval{waiting.length > 0 ? ` (${waiting.length})` : ""}
        </h2>
        {waiting.length === 0 ? (
          <p className="text-ink/70">No one is waiting. New people who try to sign in show up here; they get no email until you approve them.</p>
        ) : (
          <RequestList requests={waiting} />
        )}
        {declined.length > 0 && (
          <details>
            <summary className="cursor-pointer text-sm text-brand">Declined ({declined.length})</summary>
            <div className="mt-2">
              <RequestList requests={declined} />
            </div>
          </details>
        )}
      </section>

      <InviteForm />

      <h2 className="text-lg font-medium">Everyone with an account</h2>
      <form className="flex flex-col gap-2" role="search">
        <label htmlFor="q" className="font-medium text-brand">
          Find someone by name or email
        </label>
        <input id="q" name="q" defaultValue={q} className={field} />
      </form>
      <p className="text-ink/70">
        {shown.length} of {(people ?? []).length} people. Enrolling someone: set Account level to Trainee, pick the program and
        cohort, then Save.
      </p>
      <ul className="flex flex-col gap-4">
        {shown.map((p) => (
          <UserRow key={p.id} user={p} cohorts={cohorts ?? []} isMe={p.id === me.id} />
        ))}
      </ul>
    </div>
  );
}
