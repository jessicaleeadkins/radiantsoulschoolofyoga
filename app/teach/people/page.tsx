import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import PersonRow from "./PersonRow";
import { assignProgram } from "./actions";

const LEVEL_LABEL: Record<string, string> = { free: "Free", member: "Member", trainee: "Trainee", alumni: "Alumni" };

export default async function PeoplePage() {
  await requireStaff();
  const supabase = await createServerClient();
  const [{ data: people }, { data: cohorts }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, level, role, program, cohort_id")
      .eq("role", "student")
      .order("email"),
    supabase.from("cohorts").select("id, program, name").order("starts_on"),
  ]);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8">
      <div>
        <Link href="/teach" className="text-brand underline">
          Today
        </Link>
        <h1 className="mt-2 text-3xl font-semibold text-brand-dark">People</h1>
        <p className="mt-2">
          Enroll each student in one program. Their logged hours always go to that program; earlier hours stay on
          record.
        </p>
      </div>
      {!people?.length ? (
        <p>No students yet. People appear here after they sign in for the first time.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {people.map((p) => (
            <PersonRow
              key={p.id}
              person={{
                id: p.id,
                label: p.full_name ? `${p.full_name} · ${p.email ?? ""}` : (p.email ?? "No email"),
                status: p.program ? `${p.program} · ${LEVEL_LABEL[p.level]}` : `Not enrolled · ${LEVEL_LABEL[p.level]}`,
                program: p.program,
                cohortId: p.cohort_id,
              }}
              cohorts={cohorts ?? []}
              action={assignProgram}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
