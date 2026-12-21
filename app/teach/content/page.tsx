import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { pickCohort } from "@/lib/cohorts";
import { todayInSchoolTz } from "@/lib/practice";
import { CohortPicker, CurriculumList, AddModuleForm } from "./CurriculumList";
import { card, mainButton, muted, pageTitle, secondaryButton } from "@/components/ui";

const PROGRAMS = [
  { code: "200HR", label: "Radiance (200HR)" },
  { code: "300HR", label: "Embodiment (300HR)" },
] as const;

/** Curriculum: one program's modules, with each one's open date for the chosen cohort. */
export default async function CurriculumPage({ searchParams }: { searchParams: Promise<{ program?: string; cohort?: string }> }) {
  const asked = await searchParams;
  await requireStaff();
  const program = asked.program === "300HR" ? "300HR" : "200HR";
  const supabase = await createServerClient();

  const [{ data: modules }, { data: cohorts }, { data: lessons }, { data: assignments }] = await Promise.all([
    supabase.from("modules").select("id, number, title").eq("program", program).order("number"),
    supabase.from("cohorts").select("id, program, name, starts_on").order("starts_on", { ascending: false }),
    supabase.from("lessons").select("id, module_id"),
    supabase.from("assignments").select("id, module_id"),
  ]);
  const cohort = pickCohort(cohorts ?? [], program, asked.cohort);
  const { data: dates } = cohort
    ? await supabase.from("cohort_module_dates").select("module_id, opens_on").eq("cohort_id", cohort.id)
    : { data: [] };
  const dateFor = new Map((dates ?? []).map((d) => [d.module_id, d.opens_on]));
  const counts = new Map<string, number>();
  for (const item of [...(lessons ?? []), ...(assignments ?? [])]) counts.set(item.module_id, (counts.get(item.module_id) ?? 0) + 1);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={pageTitle}>Curriculum</h1>
        <span className="flex flex-wrap gap-2">
          <Link href="/teach/bank" className={secondaryButton}>
            Content bank
          </Link>
          <Link href="/teach/reading" className={secondaryButton}>
            Reading library
          </Link>
          <Link href="/teach/recordings" className={secondaryButton}>
            Recorded lectures
          </Link>
          <Link href={`/teach/content/add`} className={mainButton}>
            Add content
          </Link>
        </span>
      </div>

      <nav aria-label="Program">
        <ul className="inline-flex gap-1 rounded-full bg-sand-light p-1 text-sm">
          {PROGRAMS.map((p) => (
            <li key={p.code}>
              <Link
                href={`/teach/content?program=${p.code}`}
                aria-current={p.code === program ? "page" : undefined}
                className={`block min-h-10 rounded-full px-4 py-2 ${p.code === program ? "bg-white font-medium text-brand shadow-sm" : "text-ink/70 hover:text-brand"}`}
              >
                {p.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section className={`${card} flex flex-col gap-3`} aria-label="Cohort">
        {cohort ? (
          <CohortPicker
            program={program}
            current={cohort.id}
            cohorts={(cohorts ?? []).filter((c) => c.program === program).map((c) => ({ id: c.id, name: c.name }))}
          />
        ) : (
          <p className={muted}>No cohorts for this program yet. Create one to set when its modules open.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Link href={`/teach/cohorts?program=${program}#new`} className={secondaryButton}>
            New cohort
          </Link>
          <Link href={`/teach/cohorts?program=${program}`} className={secondaryButton}>
            Manage cohorts
          </Link>
          <Link href="/teach/students" className={secondaryButton}>
            Students
          </Link>
        </div>
      </section>

      <CurriculumList
        cohort={cohort ? { id: cohort.id, name: cohort.name } : null}
        today={todayInSchoolTz(new Date())}
        modules={(modules ?? []).map((m) => ({ ...m, count: counts.get(m.id) ?? 0, opensOn: dateFor.get(m.id) ?? null }))}
      />
      <AddModuleForm program={program} />
    </div>
  );
}
