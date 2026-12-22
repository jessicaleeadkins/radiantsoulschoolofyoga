import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { SubNav, REVIEW_PAGES } from "@/components/SubNav";
import { modeLabel } from "@/lib/coach";
import { ChallengeForm, PublishToggle } from "./ChallengeForms";
import { cardFlush, muted, pageTitle, sectionTitle } from "@/components/ui";
import { getTrainings } from "@/lib/trainings-data";
import { activeTrainings, labelMap } from "@/lib/trainings";

/** Teachers set Cue Coach challenges for a cohort or a training, and see how trainees did. */
export default async function TeachChallengesPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const [{ data: challenges }, { data: cohorts }, { data: attempts }] = await Promise.all([
    supabase
      .from("coach_challenges")
      .select("id, title, mode, style, program, cohort_id, due_on, published, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("cohorts").select("id, name, program").order("name"),
    supabase.from("coach_sessions").select("challenge_id, user_id, score").eq("status", "done").not("challenge_id", "is", null),
  ]);
  const cohortName = new Map((cohorts ?? []).map((c) => [c.id, c.name]));
  const trainings = await getTrainings();
  const shortName = labelMap(trainings, true);
  const results = new Map<string, Map<string, number>>();
  for (const a of attempts ?? []) {
    if (!a.challenge_id || typeof a.score !== "number") continue;
    const best = results.get(a.challenge_id) ?? new Map<string, number>();
    best.set(a.user_id, Math.max(best.get(a.user_id) ?? 0, a.score));
    results.set(a.challenge_id, best);
  }

  return (
    <div className="flex flex-col gap-6">
      <SubNav label="Review" items={REVIEW_PAGES} current="/teach/coach/challenges" />
      <div>
        <h1 className={pageTitle}>Cue Coach challenges</h1>
        <p className={muted}>Set a practice for a cohort or a whole training. Trainees get it in their bell and their Challenges list.</p>
      </div>
      <ChallengeForm
        cohorts={(cohorts ?? []).map((c) => ({ id: c.id, name: c.name }))}
        trainings={activeTrainings(trainings).map((t) => ({ code: t.code, shortName: t.shortName }))}
      />
      <section className="flex flex-col gap-3">
        <h2 className={sectionTitle}>Challenges</h2>
        {(challenges ?? []).length === 0 ? (
          <p className={muted}>None yet.</p>
        ) : (
          <ul className={`${cardFlush} divide-y divide-sand-light`}>
            {(challenges ?? []).map((c) => {
              const best = results.get(c.id);
              const avg = best && best.size ? Math.round([...best.values()].reduce((a, b) => a + b, 0) / best.size) : null;
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <Link href={`/teach/coach/challenges/${c.id}`} className="min-w-0 flex-1">
                    <span className={`block font-medium ${c.published ? "text-brand" : "text-ink/50"}`}>{c.title}</span>
                    <span className="block text-sm text-ink/60">
                      {modeLabel(c.mode)} · {c.style} · {c.cohort_id ? cohortName.get(c.cohort_id) ?? "Cohort" : `Everyone in the ${c.program ? (shortName[c.program] ?? c.program) : "training"}`}
                      {c.due_on ? ` · due ${new Date(`${c.due_on}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}
                    </span>
                    <span className="block text-sm text-ink/70">
                      {best?.size ?? 0} done{avg !== null ? ` · average best score ${avg}` : ""}
                    </span>
                  </Link>
                  <PublishToggle id={c.id} published={c.published} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
