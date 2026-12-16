import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { modeLabel } from "@/lib/coach";
import { cardFlush, eyebrow, muted, pageTitle } from "@/components/ui";

/** One challenge: each trainee's best attempt, and who hasn't tried yet. */
export default async function ChallengeResultsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const supabase = await createServerClient();
  const { data: c } = await supabase
    .from("coach_challenges")
    .select("id, title, prompt, mode, style, program, cohort_id, due_on")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();
  let people = supabase.from("profiles").select("id, full_name, email").eq("level", "trainee").is("disabled_at", null);
  if (c.cohort_id) people = people.eq("cohort_id", c.cohort_id);
  else if (c.program) people = people.eq("program", c.program);
  const [{ data: trainees }, { data: attempts }] = await Promise.all([
    people.order("full_name"),
    supabase.from("coach_sessions").select("id, user_id, score, created_at").eq("challenge_id", id).eq("status", "done").order("score", { ascending: false }),
  ]);
  const best = new Map<string, { id: string; score: number | null; tries: number }>();
  for (const a of attempts ?? []) {
    const b = best.get(a.user_id);
    if (!b) best.set(a.user_id, { id: a.id, score: a.score, tries: 1 });
    else b.tries++;
  }
  return (
    <div className="flex flex-col gap-5">
      <Link href="/teach/coach/challenges" className="text-sm text-brand underline underline-offset-4">
        ← Challenges
      </Link>
      <div>
        <p className={eyebrow}>
          {modeLabel(c.mode)} · {c.style}
        </p>
        <h1 className={pageTitle}>{c.title}</h1>
        <p className="mt-1 whitespace-pre-line">{c.prompt}</p>
        <p className={muted}>
          {best.size} of {(trainees ?? []).length} done
        </p>
      </div>
      <ul className={`${cardFlush} divide-y divide-sand-light`}>
        {(trainees ?? []).map((t) => {
          const b = best.get(t.id);
          return (
            <li key={t.id}>
              {b ? (
                <Link href={`/teach/coach/${b.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sand-light">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sand-light font-semibold text-brand">{b.score ?? "·"}</span>
                  <span className="flex-1">{t.full_name || t.email}</span>
                  <span className="text-sm text-ink/60">
                    {b.tries} {b.tries === 1 ? "try" : "tries"}
                  </span>
                </Link>
              ) : (
                <span className="flex items-center gap-3 px-4 py-3 text-ink/60">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-sand">–</span>
                  <span className="flex-1">{t.full_name || t.email}</span>
                  <span className="text-sm">Not yet</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
