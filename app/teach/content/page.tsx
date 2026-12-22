import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { pickCohort } from "@/lib/cohorts";
import { todayInSchoolTz } from "@/lib/practice";
import { CohortPicker, CurriculumList, AddModuleForm } from "./CurriculumList";
import { card, mainButton, muted, pageTitle, secondaryButton } from "@/components/ui";
import { TrainingPills } from "@/components/TrainingPills";
import { getTrainings } from "@/lib/trainings-data";
import { activeTrainings, pickTraining } from "@/lib/trainings";

/** Curriculum: one program's modules, with each one's open date for the chosen cohort. */
export default async function CurriculumPage({ searchParams }: { searchParams: Promise<{ program?: string; cohort?: string }> }) {
  const asked = await searchParams;
  const me = await requireStaff();
  const trainings = await getTrainings();
  const chosen = pickTraining(trainings, asked.program);
  const program = chosen?.code ?? "200HR";
  const selfPaced = chosen?.pacing === "self_paced";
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
          <Link href={`/teach/recordings?program=${program}`} className={secondaryButton}>
            Recorded lectures
          </Link>
          <Link href="/teach/trainings" className={secondaryButton}>
            {me.role === "admin" ? "Trainings" : "All trainings"}
          </Link>
          <Link href={`/teach/content/add`} className={mainButton}>
            Add content
          </Link>
        </span>
      </div>

      <TrainingPills trainings={activeTrainings(trainings)} current={program} href={(code) => `/teach/content?program=${code}`} label="Program" />

      <section className={`${card} flex flex-col gap-3`} aria-label="Cohort">
        {cohort ? (
          <CohortPicker
            program={program}
            current={cohort.id}
            cohorts={(cohorts ?? []).filter((c) => c.program === program).map((c) => ({ id: c.id, name: c.name }))}
          />
        ) : (
          <p className={muted}>
            {selfPaced
              ? "Self-paced: every module is open from the start. Add a cohort only if you also run this training with a group."
              : "No cohorts for this program yet. Create one to set when its modules open."}
          </p>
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
        modules={(modules ?? []).map((m) => ({
          ...m,
          count: counts.get(m.id) ?? 0,
          opensOn: dateFor.get(m.id) ?? null,
        }))}
      />
      <AddModuleForm program={program} />
    </div>
  );
}
