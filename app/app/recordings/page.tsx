import { requireSection } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { RecordingList } from "@/components/RecordingList";
import { RECORDING_COLUMNS, toRecording } from "@/lib/recordings-data";
import { myRecordingHours } from "@/lib/recordings-server";
import { card, muted, pageTitle } from "@/components/ui";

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
  const groups = (modules ?? [])
    .map((m) => ({ m, items: recordings.filter((r) => r.moduleId === m.id) }))
    .filter((g) => g.items.length > 0);
  const counts = profile.role === "student";
  const both = new Set(groups.map((g) => g.m.program)).size > 1;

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
          <section key={g.m.id} className="flex flex-col gap-3" aria-labelledby={`rec-${g.m.id}`}>
            <h2 id={`rec-${g.m.id}`} className="text-lg font-medium text-ink">
              {both ? `${g.m.program === "300HR" ? "300-hour" : "200-hour"} · ` : ""}Module {g.m.number}: {g.m.title}
            </h2>
            <RecordingList items={g.items} watched={watched} />
          </section>
        ))
      )}
    </div>
  );
}
