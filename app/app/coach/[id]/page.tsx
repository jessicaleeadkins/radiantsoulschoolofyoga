import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { languageCheck, modeLabel, type CoachResult } from "@/lib/coach";
import { Scorecard } from "../Scorecard";
import { card, eyebrow, muted, pageTitle } from "@/components/ui";

/** One practice: what they said, the scorecard, and any teacher note. */
export default async function CoachSessionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireProfile();
  const { id } = await params;
  const supabase = await createServerClient();
  const { data: s } = await supabase
    .from("coach_sessions")
    .select("id, mode, style, class_level, depth, pose, input, result, score, minutes, teacher_note, teacher_note_at, created_at, status")
    .eq("id", id)
    .maybeSingle();
  if (!s || s.status !== "done") notFound();
  const result = s.result as unknown as CoachResult;
  return (
    <div className="flex flex-col gap-5">
      <Link href="/app/coach/history" className="text-sm text-brand underline underline-offset-4">
        ← Your history
      </Link>
      <div>
        <p className={eyebrow}>
          {modeLabel(s.mode)} · {s.style} · {s.depth}-hour
        </p>
        <h1 className={pageTitle}>{s.pose || modeLabel(s.mode)}</h1>
        <p className={muted}>
          {new Date(s.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" })}
          {s.minutes ? ` · ${s.minutes} min toward hours` : ""}
        </p>
      </div>
      {s.teacher_note && (
        <div className="rounded-2xl bg-teal/10 p-4">
          <p className="font-medium text-brand">Note from your teacher</p>
          <p className="mt-1 whitespace-pre-line">{s.teacher_note}</p>
        </div>
      )}
      <div className={card}>
        <p className="text-sm font-medium text-ink/70">{s.mode === "ask" ? "You asked" : "What you shared"}</p>
        <p className="mt-1 whitespace-pre-line">{s.input}</p>
      </div>
      <div className={card}>
        <Scorecard result={result} language={s.mode === "cue" || s.mode === "sequence" ? languageCheck(s.input) : null} />
      </div>
    </div>
  );
}
