import { requireAdmin } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { UserRow } from "@/app/teach/users/UserRow";
import { field } from "@/components/ui";

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireAdmin();
  const { q = "" } = await searchParams;
  const supabase = await createServerClient();
  const [{ data: people }, { data: cohorts }] = await Promise.all([
    supabase.from("profiles").select("id, email, full_name, role, level, program, cohort_id, created_at").order("created_at"),
    supabase.from("cohorts").select("id, name, program").order("program"),
  ]);

  const needle = q.trim().toLowerCase();
  const shown = (people ?? []).filter(
    (p) => !needle || (p.email ?? "").toLowerCase().includes(needle) || (p.full_name ?? "").toLowerCase().includes(needle),
  );

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-medium text-brand">Users</h1>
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
