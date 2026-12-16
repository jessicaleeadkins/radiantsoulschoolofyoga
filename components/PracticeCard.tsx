import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { easternToday } from "@/lib/pricing";
import { weekStreak } from "@/lib/streak";
import { Icon } from "@/components/Icon";
import { card } from "@/components/ui";

/** Your practice: weeks in a row with a live class and classes taken, with the next live class right under them. */
export async function PracticeCard({ nextClass = null }: { nextClass?: { title: string; when: string } | null }) {
  const supabase = await createServerClient();
  const { data } = await supabase.rpc("my_practice");
  const practice = (data as { classes: number; weeks: string[] } | null) ?? { classes: 0, weeks: [] };
  const streak = weekStreak(practice.weeks, easternToday());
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
        <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full bg-accent/15 text-accent">
          <Icon name="flame" className="h-5 w-5" />
          <span className="text-sm font-semibold leading-none">{streak}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-ink">
            {streak > 0 ? `${streak} ${streak === 1 ? "week" : "weeks"} in a row` : "Start a streak this week"}
          </span>
          <span className="block text-sm text-ink/60">
            {practice.classes} live {practice.classes === 1 ? "class" : "classes"} taken
            {streak > 0 ? " · take one this week to keep it going" : " · take a live class to begin"}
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
