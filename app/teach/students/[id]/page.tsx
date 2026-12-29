import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { todayInSchoolTz } from "@/lib/practice";
import { CohortSelect, ModuleSetting } from "./StudentCurriculum";
import { card, muted, pageTitle, secondaryButton, sectionTitle } from "@/components/ui";
import { ViewAsButton } from "@/components/ViewAsButton";
import { canViewAs } from "@/lib/view-as";

/** One student's own curriculum: cohort, their dates, elective tracks, and extras just for them. */
export default async function StudentCurriculumPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ viewas?: string }>;
}) {
  const { id } = await params;
  const { viewas } = await searchParams;
  const me = await requireStaff();
  const supabase = await createServerClient();
  const { data: student } = await supabase.from("profiles").select("id, full_name, email, level, program, cohort_id, role, disabled_at, is_demo").eq("id", id).maybeSingle();
  if (!student || !student.program) notFound();

  const [{ data: modules }, { data: cohorts }, { data: cohortDates }, { data: ownDates }, { data: choices }, { data: lessons }, { data: assignments }] =
    await Promise.all([
      supabase.from("modules").select("id, number, title").eq("program", student.program).order("number"),
      supabase.from("cohorts").select("id, name").eq("program", student.program).order("starts_on", { ascending: false }),
      student.cohort_id
        ? supabase.from("cohort_module_dates").select("module_id, opens_on").eq("cohort_id", student.cohort_id)
        : Promise.resolve({ data: [] as { module_id: string; opens_on: string }[] }),
      supabase.from("student_module_dates").select("module_id, opens_on").eq("user_id", student.id),
      supabase.from("track_choices").select("module_id, track").eq("user_id", student.id),
      supabase.from("lessons").select("id, module_id, title, track, only_for"),
      supabase.from("assignments").select("id, module_id, title, track, only_for"),
    ]);

  const cohortDate = new Map((cohortDates ?? []).map((d) => [d.module_id, d.opens_on]));
  const own = new Map((ownDates ?? []).map((d) => [d.module_id, d.opens_on]));
  const chosen = new Map((choices ?? []).map((c) => [c.module_id, c.track]));
  const items = [...(lessons ?? []), ...(assignments ?? [])];
  const tracksIn = (moduleId: string) => [...new Set(items.filter((i) => i.module_id === moduleId && i.track).map((i) => i.track!))].sort();
  const extras = items.filter((i) => i.only_for === student.id);
  const name = student.full_name || student.email || "This student";
  const moduleTitle = new Map((modules ?? []).map((m) => [m.id, `Module ${m.number}: ${m.title}`]));

  return (
    <div className="flex flex-col gap-6">
      <Link href="/teach/students" className="text-brand underline-offset-4 hover:underline">
        ← Students
      </Link>
      <div>
        <h1 className={pageTitle}>{name}</h1>
        <p className={muted}>
          {student.program} · {student.level === "alumni" ? "Graduate: every module is open" : "Trainee"}
        </p>
      </div>
      {canViewAs(me, student) && (
        <ViewAsButton targetId={student.id} name={name} returnTo={`/teach/students/${student.id}`} isDemo={student.is_demo} problem={viewas} />
      )}

      <Link href={`/teach/coach?student=${student.id}`} className={`${secondaryButton} self-start`}>
        Cue Coach scorecards
      </Link>

      <section className={`${card} flex flex-col gap-2`}>
        <CohortSelect userId={student.id} current={student.cohort_id} cohorts={cohorts ?? []} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className={sectionTitle}>Modules</h2>
        <p className={muted}>Each module follows the cohort&rsquo;s date unless you set one just for {name}.</p>
        <ul className="flex flex-col gap-2">
          {(modules ?? []).map((m) => (
            <ModuleSetting
              key={m.id}
              userId={student.id}
              today={todayInSchoolTz(new Date())}
              mod={{ id: m.id, number: m.number, title: m.title }}
              cohortDate={cohortDate.get(m.id) ?? null}
              own={own.has(m.id) ? { opensOn: own.get(m.id) ?? null } : null}
              tracks={tracksIn(m.id)}
              chosenTrack={chosen.get(m.id) ?? ""}
              isGraduate={student.level === "alumni"}
            />
          ))}
        </ul>
      </section>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className={sectionTitle}>Extra work just for {name}</h2>
        {extras.length === 0 ? (
          <p className={muted}>None yet. Extras show up in their module&rsquo;s path, and only {name} sees them.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {extras.map((e) => (
              <li key={e.id}>
                <Link href={`/teach/modules/${e.module_id}`} className="text-brand underline-offset-4 hover:underline">
                  {e.title}
                </Link>
                <span className="text-sm text-ink/60"> · {moduleTitle.get(e.module_id)}</span>
              </li>
            ))}
          </ul>
        )}
        <Link href={`/teach/content/add?for=${student.id}`} className={`${secondaryButton} self-start`}>
          Add extra work for {name}
        </Link>
      </section>
    </div>
  );
}
