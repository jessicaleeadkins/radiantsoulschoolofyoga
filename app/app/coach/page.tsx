import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { dailyLimit, depthFor, modeLabel, startOfEasternDay } from "@/lib/coach";
import { CoachStudio } from "./CoachStudio";
import { SubNav, COACH_PAGES } from "@/components/SubNav";
import { cardFlush, eyebrow, muted, pageTitle, sectionTitle } from "@/components/ui";

export const metadata = { title: "Cue Coach" };

/** Practice cueing with the AI coach, and see past practices. */
export default async function CoachPage({ searchParams }: { searchParams: Promise<{ challenge?: string }> }) {
  const me = await requireProfile();
  const { challenge: challengeId } = await searchParams;
  const supabase = await createServerClient();
  const { data: challenge } = challengeId
    ? await supabase
        .from("coach_challenges")
        .select("id, title, prompt, mode, style, class_level, pose, theme, due_on")
        .eq("id", challengeId)
        .maybeSingle()
    : { data: null };
  const staff = me.role === "teacher" || me.role === "admin";
  const depth = depthFor(me.program);
  const [{ data: today }, { data: history }] = await Promise.all([
    supabase.from("coach_sessions").select("id, status").eq("user_id", me.id).gte("created_at", startOfEasternDay().toISOString()),
    supabase
      .from("coach_sessions")
      .select("id, mode, style, pose, score, created_at, teacher_note")
      .eq("user_id", me.id)
      .eq("status", "done")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const used = (today ?? []).filter((s) => s.status !== "failed").length;
  const remaining = Math.max(0, dailyLimit(me.role) - used);

  return (
    <div className="flex flex-col gap-6">
      <SubNav label="Cue Coach" items={COACH_PAGES} current="/app/coach" />
      <div>
        <p className={eyebrow}>{staff ? "Teacher view" : depth === "300" ? "300-hour coaching" : "200-hour coaching"}</p>
        <h1 className={pageTitle}>Cue Coach</h1>
        <p className={muted}>
          Practice cues, whole classes and Dharma talks out loud, and get a scorecard on trauma-informed language, alignment, breath, body, theme,
          Sanskrit and pacing
          {depth === "300" || staff ? ", plus meridians and hands-on adjustments at the 300-hour level" : ""}. Scored practices count toward your
          Professional Essentials hours once your teacher approves them.
        </p>
      </div>

      <CoachStudio key={challenge?.id ?? "free"} staff={staff} depth={depth} remaining={remaining} challenge={challenge} />

      <section className="flex flex-col gap-3">
        <h2 className={sectionTitle}>Your practices</h2>
        {(history ?? []).length === 0 ? (
          <p className={muted}>Your scorecards will appear here.</p>
        ) : (
          <ul className={`${cardFlush} divide-y divide-sand-light`}>
            {(history ?? []).map((s) => (
              <li key={s.id}>
                <Link href={`/app/coach/${s.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sand-light">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand-light font-semibold text-brand">
                    {typeof s.score === "number" ? s.score : "·"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{s.pose || modeLabel(s.mode)}</span>
                    <span className="block text-sm text-ink/60">
                      {modeLabel(s.mode)} · {s.style} ·{" "}
                      {new Date(s.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })}
                      {s.teacher_note ? " · teacher note" : ""}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
