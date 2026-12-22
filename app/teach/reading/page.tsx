import Link from "next/link";
import { getTrainings } from "@/lib/trainings-data";
import { activeTrainings, labelMap } from "@/lib/trainings";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { AddReadingForm, ReadingAdminList } from "@/app/teach/reading/ReadingAdmin";

export const metadata = { title: "Reading library" };

/** Teachers add the student manuals and books each training reads. */
export default async function TeachReadingPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const [{ data: rows }, { data: modules }] = await Promise.all([
    supabase
      .from("readings")
      .select("id, title, author, url, kind, programs, module_id, note, sort, published")
      .order("kind")
      .order("sort")
      .order("title"),
    supabase.from("modules").select("id, program, number, title").order("program").order("number"),
  ]);
  const trainings = await getTrainings();
  const active = activeTrainings(trainings);
  const choices = {
    choices: active.map((t) => ({ code: t.code, shortName: t.shortName })),
    names: labelMap(trainings, true),
  };
  const live = (modules ?? []).filter((m) => active.some((t) => t.code === m.program));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <Link href="/teach/content" className="text-brand underline-offset-4 hover:underline">
          ← Curriculum
        </Link>
        <h1 className="text-2xl font-medium text-brand">Reading library</h1>
        <p className="text-ink/70">
          The student manual and books for each training. Students and graduates of that training see them under Training → Reading.
        </p>
      </div>
      <AddReadingForm modules={live} trainings={choices} />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Readings</h2>
        <ReadingAdminList rows={rows ?? []} modules={live} trainings={choices} />
      </section>
    </div>
  );
}
