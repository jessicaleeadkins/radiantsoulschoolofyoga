import { requireSection } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { RecordingList } from "@/components/RecordingList";
import { RECORDING_COLUMNS, toRecording } from "@/lib/recordings-data";
import { myRecordingHours } from "@/lib/recordings-server";
import { card, muted, pageTitle } from "@/components/ui";
import { getTrainings } from "@/lib/trainings-data";
import { trainingLabel } from "@/lib/trainings";

export const metadata = { title: "Recorded lectures" };

/** Every recorded lecture you can watch, by module. */
export default async function RecordingsPage() {
  const profile = await requireSection("training");
  const supabase = await createServerClient();
  const [{ data: rows }, { data: modules }, watched] = await Promise.all([
    supabase.from("lecture_recordings").select(RECORDING_COLUMNS).eq("published", true).order("sort").order("created_at"),
    supabase.from("modules").select("id, program, number, title").order("program").order("number"),
    myRecordingHours(supabase, profile.id),
  ]);
  const recordings = (rows ?? []).map(toRecording);
  const trainings = await getTrainings();
  const programs = [...trainings.map((t) => t.code), ...recordings.map((r) => r.program)]
    .filter((p, i, all) => all.indexOf(p) === i)
    .filter((p) => recordings.some((r) => r.program === p));
  const both = programs.length > 1;
  const trainingName = (p: string) => trainingLabel(trainings, p, true);
  // Each training's recordings for the whole training first, then each module's, in module order.
  const groups = programs.flatMap((p) => [
    { key: `${p}-all`, title: both ? `${trainingName(p)} · Whole training` : "For the whole training", items: recordings.filter((r) => r.program === p && !r.moduleId) },
    ...(modules ?? [])
      .filter((m) => m.program === p)
      .map((m) => ({
        key: m.id,
        title: `${both ? `${trainingName(p)} · ` : ""}Module ${m.number}: ${m.title}`,
        items: recordings.filter((r) => r.moduleId === m.id),
      })),
  ]).filter((g) => g.items.length > 0);
  const counts = profile.role === "student";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className={pageTitle}>Recorded lectures</h1>
        <p className={muted}>
          Sessions recorded for anyone who missed one or trains online.
          {counts ? " Watch one all the way through and its hours go to your teacher to confirm." : ""}
        </p>
      </div>
      {groups.length === 0 ? (
        <p className={card}>No recordings yet. They&rsquo;ll appear here as your modules open.</p>
      ) : (
        groups.map((g) => (
          <section key={g.key} className="flex flex-col gap-3" aria-labelledby={`rec-${g.key}`}>
            <h2 id={`rec-${g.key}`} className="text-lg font-medium text-ink">
              {g.title}
            </h2>
            <RecordingList items={g.items} watched={watched} />
          </section>
        ))
      )}
    </div>
  );
}
