import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { card, muted, pageTitle, sectionTitle } from "@/components/ui";

/** Trainees and graduates by cohort, each opening their own curriculum. */
export default async function StudentsPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const [{ data: people }, { data: cohorts }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, level, program, cohort_id, is_demo").in("level", ["trainee", "alumni"]).order("full_name"),
    supabase.from("cohorts").select("id, name, program, starts_on").order("starts_on", { ascending: false }),
  ]);
  const groups = [
    ...(cohorts ?? []).map((c) => ({ key: c.id, title: c.name, people: (people ?? []).filter((p) => p.cohort_id === c.id) })),
    { key: "none", title: "Not in a cohort yet", people: (people ?? []).filter((p) => !p.cohort_id) },
  ].filter((g) => g.people.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/teach/content" className="text-brand underline-offset-4 hover:underline">
        ← Curriculum
      </Link>
      <div>
        <h1 className={pageTitle}>Students</h1>
        <p className={muted}>Open a student to change their cohort, open or close a module just for them, pick their elective track, or add extra work.</p>
        <Link href="/teach/students/study" className="mt-2 inline-block font-medium text-brand underline underline-offset-4">
          Study streaks and training breaks
        </Link>
      </div>
      {groups.length === 0 && <p className={card}>No trainees or graduates yet.</p>}
      {groups.map((g) => (
        <section key={g.key} className="flex flex-col gap-2">
          <h2 className={sectionTitle}>{g.title}</h2>
          <ul className="flex flex-col gap-2">
            {g.people.map((p) => (
              <li key={p.id}>
                <Link href={`/teach/students/${p.id}`} className={`${card} flex items-center justify-between gap-3 py-4 hover:ring-2 hover:ring-accent`}>
                  <span>
                    <span className="block font-medium text-brand">{p.full_name || p.email}</span>
                    <span className="text-sm text-ink/60">
                      {p.program} · {p.level === "alumni" ? "Graduate" : "Trainee"}
                      {p.is_demo && " · Demo"}
                    </span>
                  </span>
                  <span className="text-sm text-ink/60">Curriculum</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
