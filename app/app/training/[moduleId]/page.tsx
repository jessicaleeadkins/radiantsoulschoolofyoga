import Link from "next/link";
import { notFound } from "next/navigation";
import { RecordingList } from "@/components/RecordingList";
import { RECORDING_COLUMNS, toRecording } from "@/lib/recordings-data";
import { myRecordingHours } from "@/lib/recordings-server";
import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadTraining } from "@/lib/training-data";
import { todayInSchoolTz } from "@/lib/practice";
import { ModuleView } from "@/components/ModuleView";
import { ReadingList } from "@/components/ReadingList";
import { groupReadings } from "@/lib/readings";
import { secondaryButton } from "@/components/ui";

export default async function ModulePage({ params }: { params: Promise<{ moduleId: string }> }) {
  const { moduleId } = await params;
  const profile = await requireProfile();
  const supabase = await createServerClient();

  // Students open modules of their own program; teachers open either program's released modules.
  let program = profile.program;
  if (isStaffRole(profile.role)) {
    const { data: m } = await supabase.from("modules").select("program").eq("id", moduleId).maybeSingle();
    program = m?.program ?? null;
  }
  if (!program) notFound();

  const [training, { data: readings }, { data: recordings }, watched] = await Promise.all([
    loadTraining(supabase, profile.id, program, todayInSchoolTz(new Date())),
    supabase.from("readings").select("id, title, author, url, kind, programs, module_id, note, sort").eq("module_id", moduleId).eq("published", true),
    supabase.from("lecture_recordings").select(RECORDING_COLUMNS).eq("module_id", moduleId).eq("published", true).order("sort").order("created_at"),
    myRecordingHours(supabase, profile.id),
  ]);
  const mod = training.modules.find((m) => m.id === moduleId);
  if (!mod || !mod.open) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/app/training?program=${program}`} className="text-brand underline-offset-4 hover:underline">
          ← {profile.program === program ? "My Training" : "Coursework"}
        </Link>
        {isStaffRole(profile.role) && (
          <Link href={`/teach/modules/${mod.id}`} className={secondaryButton}>
            Edit this module
          </Link>
        )}
      </div>
      {/* Teachers browsing the coursework are never locked out; students follow the quizzes in order. */}
      <ModuleView
        mod={isStaffRole(profile.role) ? { ...mod, locked: new Set<string>() } : mod}
        doneIds={training.doneIds}
        latest={training.latest}
        quizIds={training.quizIds}
      />
      {(readings ?? []).length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="module-reading">
          <h2 id="module-reading" className="text-lg font-medium text-ink">
            Reading for this module
          </h2>
          <ReadingList items={groupReadings(readings ?? []).flatMap((g) => g.items)} />
        </section>
      )}
      {(recordings ?? []).length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="module-recordings">
          <h2 id="module-recordings" className="text-lg font-medium text-ink">
            Recorded lectures
          </h2>
          <RecordingList items={(recordings ?? []).map(toRecording)} watched={watched} />
        </section>
      )}
    </div>
  );
}
