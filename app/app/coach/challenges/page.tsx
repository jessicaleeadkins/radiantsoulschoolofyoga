import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { modeLabel } from "@/lib/coach";
import { easternToday } from "@/lib/pricing";
import { SubNav, COACH_PAGES } from "@/components/SubNav";
import { cardFlush, muted, pageTitle } from "@/components/ui";

export const metadata = { title: "Challenges · Cue Coach" };

/** Challenges from teachers, with the trainee's best score on each. */
export default async function ChallengesPage() {
  const me = await requireProfile();
  const supabase = await createServerClient();
  const [{ data: challenges }, { data: mine }] = await Promise.all([
    supabase
      .from("coach_challenges")
      .select("id, title, prompt, mode, style, pose, due_on, created_at")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("coach_sessions").select("challenge_id, score").eq("user_id", me.id).eq("status", "done").not("challenge_id", "is", null),
  ]);
  const best = new Map<string, number>();
  for (const s of mine ?? []) {
    if (!s.challenge_id || typeof s.score !== "number") continue;
    best.set(s.challenge_id, Math.max(best.get(s.challenge_id) ?? 0, s.score));
  }
  const today = easternToday();
  const open = (challenges ?? []).filter((c) => !best.has(c.id));
  const done = (challenges ?? []).filter((c) => best.has(c.id));
  const due = (d: string | null) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : null);

  const row = (c: NonNullable<typeof challenges>[number]) => (
    <li key={c.id}>
      <Link href={`/app/coach?challenge=${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sand-light">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand-light font-semibold text-brand">
          {best.has(c.id) ? best.get(c.id) : "→"}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{c.title}</span>
          <span className="block truncate text-sm text-ink/60">
            {modeLabel(c.mode)} · {c.style}
            {c.pose ? ` · ${c.pose}` : ""}
            {c.due_on ? ` · ${c.due_on < today && !best.has(c.id) ? "was due" : "due"} ${due(c.due_on)}` : ""}
          </span>
        </span>
        <span className="text-sm font-medium text-brand">{best.has(c.id) ? "Try again" : "Start"}</span>
      </Link>
    </li>
  );

  return (
    <div className="flex flex-col gap-6">
      <SubNav label="Cue Coach" items={COACH_PAGES} current="/app/coach/challenges" />
      <div>
        <h1 className={pageTitle}>Challenges</h1>
        <p className={muted}>Your teachers set these. Each one is a practice, so it counts toward your daily practices and your hours.</p>
      </div>
      {(challenges ?? []).length === 0 && <p className={muted}>No challenges yet. When a teacher sets one, it&rsquo;ll be here and in your bell.</p>}
      {open.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium text-brand">To do</h2>
          <ul className={`${cardFlush} divide-y divide-sand-light`}>{open.map(row)}</ul>
        </section>
      )}
      {done.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium text-brand">Done (your best score)</h2>
          <ul className={`${cardFlush} divide-y divide-sand-light`}>{done.map(row)}</ul>
        </section>
      )}
    </div>
  );
}
