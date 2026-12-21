import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { RECORDING_COLUMNS, toRecording } from "@/lib/recordings-data";
import { RecordingsManager } from "./RecordingsManager";
import { muted, pageTitle } from "@/components/ui";

export const metadata = { title: "Recorded lectures" };

const PROGRAMS = [
  { code: "200HR", label: "Radiance (200HR)" },
  { code: "300HR", label: "Embodiment (300HR)" },
] as const;

/** One training's recorded lectures: add them here, in a module or for the whole training. */
export default async function TeachRecordingsPage({ searchParams }: { searchParams: Promise<{ program?: string }> }) {
  const asked = await searchParams;
  await requireStaff();
  const program = asked.program === "300HR" ? "300HR" : "200HR";
  const supabase = await createServerClient();
  const [{ data: rows }, { data: modules }, { data: categories }] = await Promise.all([
    supabase.from("lecture_recordings").select(RECORDING_COLUMNS).eq("program", program).order("sort").order("created_at"),
    supabase.from("modules").select("id, number, title").eq("program", program).order("number"),
    supabase.from("ya_categories").select("id, name").eq("program", program).order("sort"),
  ]);
  const recordings = (rows ?? []).map(toRecording);
  const mods = modules ?? [];
  // Shown as students see them: the whole training's first, then each module's, in module order.
  const ordered = [
    ...recordings.filter((r) => !r.moduleId),
    ...mods.flatMap((m) => recordings.filter((r) => r.moduleId === m.id)),
  ];

  return (
    <div className="flex flex-col gap-6">
      <Link href="/teach/content" className="text-brand underline-offset-4 hover:underline">
        ← Curriculum
      </Link>
      <div>
        <h1 className={pageTitle}>Recorded lectures</h1>
        <p className={muted}>
          Recordings of sessions for anyone who missed one, joined by live stream, or trains online. Upload each to YouTube as Unlisted and
          paste its link. Everyone in the training (graduates too) can watch; one in a module opens with that module. Watching one through logs
          its hours for you to confirm.
        </p>
      </div>
      <nav aria-label="Training">
        <ul className="inline-flex gap-1 rounded-full bg-sand-light p-1 text-sm">
          {PROGRAMS.map((p) => (
            <li key={p.code}>
              <Link
                href={`/teach/recordings?program=${p.code}`}
                aria-current={p.code === program ? "page" : undefined}
                className={`block min-h-10 rounded-full px-4 py-2 ${p.code === program ? "bg-white font-medium text-brand shadow-sm" : "text-ink/70 hover:text-brand"}`}
              >
                {p.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <RecordingsManager key={program} place={{ program, modules: mods }} recordings={ordered} categories={categories ?? []} />
    </div>
  );
}
