import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { languageCheck, modeLabel, type CoachResult } from "@/lib/coach";
import { Scorecard } from "@/app/app/coach/Scorecard";
import { NoteForm } from "./NoteForm";
import { card, eyebrow, muted, pageTitle } from "@/components/ui";

/** One trainee's practice, with a note for them. */
export default async function TeachCoachSessionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const supabase = await createServerClient();
  const { data: s } = await supabase
    .from("coach_sessions")
    .select("id, user_id, mode, style, class_level, depth, pose, input, result, minutes, teacher_note, created_at, status")
    .eq("id", id)
    .maybeSingle();
  if (!s || s.status !== "done") notFound();
  const { data: who } = await supabase.from("profiles").select("full_name, email").eq("id", s.user_id).maybeSingle();
  return (
    <div className="flex flex-col gap-5">
      <Link href={`/teach/coach?student=${s.user_id}`} className="text-sm text-brand underline underline-offset-4">
        ← {who?.full_name || who?.email || "Practices"}
      </Link>
      <div>
        <p className={eyebrow}>
          {modeLabel(s.mode)} · {s.style} · {s.class_level} · {s.depth}-hour
        </p>
        <h1 className={pageTitle}>{s.pose || modeLabel(s.mode)}</h1>
        <p className={muted}>
          {new Date(s.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" })}
          {s.minutes ? ` · ${s.minutes} min logged for approval in Hours` : ""}
        </p>
      </div>
      <div className={card}>
        <p className="text-sm font-medium text-ink/70">What they shared</p>
        <p className="mt-1 whitespace-pre-line">{s.input}</p>
      </div>
      <div className={card}>
        <Scorecard result={s.result as unknown as CoachResult} language={s.mode === "cue" || s.mode === "sequence" ? languageCheck(s.input) : null} />
      </div>
      <NoteForm sessionId={s.id} initial={s.teacher_note ?? ""} />
    </div>
  );
}
