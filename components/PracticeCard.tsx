import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { readStreaks, thisWeekLabel, weeksLabel } from "@/lib/streaks";
import { Icon } from "@/components/Icon";
import { card } from "@/components/ui";

/**
 * Your practice: weeks in a row with a class, live or on demand, and this week's progress toward your goal,
 * with the next live class right under them.
 */
export async function PracticeCard({ nextClass = null }: { nextClass?: { title: string; when: string } | null }) {
  const supabase = await createServerClient();
  const { data } = await supabase.rpc("my_streaks");
  const s = readStreaks(data);
  const streak = s.practice.weeks;
  return (
    <section className={`${card} flex flex-col gap-4`} aria-labelledby="practice-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="practice-title" className="text-lg font-medium text-ink">
          Your practice
        </h2>
        <Link href="/app/library?favorites=1" className="inline-flex items-center gap-1 text-sm font-medium text-brand underline-offset-4 hover:underline">
          <Icon name="heart" className="h-4 w-4" />
          Favorites
        </Link>
      </div>
      <div className="flex items-center gap-4">
        <StreakBadge weeks={streak} done={s.practice.thisWeek} goal={s.practice.goal} />
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-ink">{streak > 0 ? weeksLabel(streak) : "Start a streak this week"}</span>
          <span className="block text-sm text-ink/60">
            {thisWeekLabel(s.practice.thisWeek, s.practice.goal, ["class", "classes"])} · {s.classes} taken in all
          </span>
          <span className="block text-sm text-ink/60">
            {s.practice.thisWeek > 0 ? "This week counts. " : "A live or on-demand class keeps it going. "}
            <Link href="/app/settings#goals" className="text-brand underline underline-offset-4">
              {s.practice.goal ? "Change goal" : "Set a weekly goal"}
            </Link>
          </span>
        </span>
      </div>
      {nextClass && (
        <Link href="/app/classes" className="-mx-2 flex items-center gap-3 rounded-xl border-t border-sand-light px-2 pt-4 hover:bg-sand-light">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand-light text-brand">
            <Icon name="video" className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-ink/60">Next live class</span>
            <span className="block truncate font-medium text-brand">{nextClass.title}</span>
            <span className="block text-sm">{nextClass.when}</span>
          </span>
          <Icon name="chevron" className="h-5 w-5 text-brand" />
        </Link>
      )}
    </section>
  );
}

/** The streak number in a ring that fills toward this week's goal. */
export function StreakBadge({ weeks, done, goal, icon = "flame" }: { weeks: number; done: number; goal: number | null; icon?: "flame" | "reading" }) {
  const pct = goal ? Math.min(1, done / goal) : done > 0 ? 1 : 0;
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative flex h-14 w-14 shrink-0 items-center justify-center text-accent">
      <svg viewBox="0 0 60 60" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="30" cy="30" r={r} fill="none" strokeWidth="4" className="stroke-accent/15" />
        <circle cx="30" cy="30" r={r} fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-accent" strokeDasharray={`${c * pct} ${c}`} />
      </svg>
      <span className="flex flex-col items-center">
        <Icon name={icon} className="h-5 w-5" />
        <span className="text-sm font-semibold leading-none">{weeks}</span>
      </span>
    </span>
  );
}
