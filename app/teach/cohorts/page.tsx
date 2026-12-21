import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { CohortRow, NewCohortForm } from "./CohortForms";
import { card, muted, pageTitle, sectionTitle } from "@/components/ui";

import { getTrainings } from "@/lib/trainings-data";
import { activeTrainings, pickTraining } from "@/lib/trainings";

/** Create cohorts, rename them, set their dates. Module dates per cohort are set in Curriculum. */
export default async function CohortsPage({ searchParams }: { searchParams: Promise<{ program?: string }> }) {
  const { program: asked } = await searchParams;
  await requireStaff();
  const trainings = await getTrainings();
  const program = pickTraining(trainings, asked)?.code ?? "200HR";
  const shown = activeTrainings(trainings);
  const supabase = await createServerClient();
  const [{ data: cohorts }, { data: people }] = await Promise.all([
    supabase.from("cohorts").select("id, program, name, starts_on, ends_on").order("starts_on", { ascending: false }),
    supabase.from("profiles").select("cohort_id").not("cohort_id", "is", null),
  ]);
  const studentCount = new Map<string, number>();
  for (const p of people ?? []) if (p.cohort_id) studentCount.set(p.cohort_id, (studentCount.get(p.cohort_id) ?? 0) + 1);
  const all = cohorts ?? [];

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/teach/content?program=${program}`} className="text-brand underline-offset-4 hover:underline">
        ← Curriculum
      </Link>
      <div>
        <h1 className={pageTitle}>Cohorts</h1>
        <p className={muted}>Every cohort of a program follows the same lessons, each on its own dates. Place students in a cohort from People.</p>
      </div>

      {shown.map((t) => {
        const list = all.filter((c) => c.program === t.code);
        // A self-paced training with no groups doesn't need a section here.
        if (list.length === 0 && t.pacing === "self_paced" && t.code !== program) return null;
        return (
          <section key={t.code} className="flex flex-col gap-2">
            <h2 className={sectionTitle}>{t.name}</h2>
            {list.length === 0 ? (
              <p className={`${card} ${muted}`}>No cohorts yet.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {list.map((c) => (
                  <CohortRow key={c.id} cohort={c} students={studentCount.get(c.id) ?? 0} />
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <section id="new" className={`${card} flex scroll-mt-24 flex-col gap-3`}>
        <h2 className={sectionTitle}>New cohort</h2>
        <NewCohortForm
          program={program}
          cohorts={all.map((c) => ({
            id: c.id,
            program: c.program,
            name: c.name,
          }))}
          trainings={shown.map((t) => ({ code: t.code, name: t.name }))}
        />
      </section>
    </div>
  );
}
