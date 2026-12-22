import Link from "next/link";
import { getTrainings } from "@/lib/trainings-data";
import { trainingLabel } from "@/lib/trainings";
import { notFound } from "next/navigation";
import { requireSection } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { toEmbedUrl } from "@/lib/embeds";
import { lengthLabel } from "@/lib/recordings";
import { RECORDING_COLUMNS, toRecording } from "@/lib/recordings-data";
import { RecordingPlayer, type HoursState } from "./RecordingPlayer";
import { muted, pageTitle } from "@/components/ui";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fmt = (d: string) => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

/** One recorded lecture, with its hours logged once it has been watched through. */
export default async function RecordingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const profile = await requireSection("training");
  const supabase = await createServerClient();
  const { data: row } = await supabase.from("lecture_recordings").select(RECORDING_COLUMNS).eq("id", id).maybeSingle();
  if (!row) notFound();
  const r = toRecording(row);
  const [{ data: mod }, { data: log }] = await Promise.all([
    r.moduleId ? supabase.from("modules").select("id, number, title").eq("id", r.moduleId).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("practice_logs").select("status").eq("user_id", profile.id).eq("recording_id", r.id).maybeSingle(),
  ]);
  const embed = toEmbedUrl("youtube", r.url);
  const counts = profile.role === "student" && (profile.level === "trainee" || profile.level === "alumni");
  const state: HoursState = !counts ? "not_counted" : ((log?.status as HoursState | undefined) ?? "none");

  return (
    <div className="flex flex-col gap-5">
      <Link href="/app/recordings" className="text-brand underline-offset-4 hover:underline">
        ← Recorded lectures
      </Link>
      <div>
        <h1 className={pageTitle}>{r.title}</h1>
        <p className={muted}>
          {mod ? (
            <Link href={`/app/training/${mod.id}`} className="underline underline-offset-4">
              Module {mod.number}: {mod.title}
            </Link>
          ) : (
            <span>{trainingLabel(await getTrainings(), r.program, true)} training</span>
          )}
          {" · "}
          {lengthLabel(r.minutes)}
          {r.recordedOn ? ` · recorded ${fmt(r.recordedOn)}` : ""}
        </p>
      </div>
      {embed ? (
        <RecordingPlayer id={r.id} embed={embed} title={r.title} minutes={r.minutes} state={state} />
      ) : (
        <p className="text-red-800">This recording&rsquo;s link isn&rsquo;t working. Please let your teacher know.</p>
      )}
      {r.description && <p className="whitespace-pre-wrap">{r.description}</p>}
    </div>
  );
}
