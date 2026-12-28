import type { createServerClient } from "@/lib/supabase/server";
import { getTrainings } from "@/lib/trainings-data";
import { activeTrainings } from "@/lib/trainings";

type Supabase = Awaited<ReturnType<typeof createServerClient>>;

/** Trainings with hours categories (the ones a lab can count toward), and their groups. */
export async function labOptions(supabase: Supabase) {
  const [trainings, { data: cats }, { data: cohorts }] = await Promise.all([
    getTrainings(),
    supabase.from("ya_categories").select("program"),
    supabase.from("cohorts").select("id, name, program, ends_on").order("starts_on", { ascending: false }),
  ]);
  const withHours = new Set((cats ?? []).map((c) => c.program));
  return {
    trainings: activeTrainings(trainings)
      .filter((t) => withHours.has(t.code))
      .map((t) => ({ code: t.code, name: t.name })),
    cohorts: (cohorts ?? []).map((c) => ({ id: c.id, name: c.name, program: c.program })),
    names: new Map(trainings.map((t) => [t.code, t.shortName || t.name])),
  };
}
