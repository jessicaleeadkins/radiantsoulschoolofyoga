import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { easternToday } from "@/lib/pricing";
import { weekStreak } from "@/lib/streak";
import { Icon } from "@/components/Icon";
import { card } from "@/components/ui";

/** Your practice: weeks in a row with a live class, classes taken, and your favorite library classes. */
export async function PracticeCard() {
  const supabase = await createServerClient();
  const { data } = await supabase.rpc("my_practice");
  const practice = (data as { classes: number; weeks: string[] } | null) ?? { classes: 0, weeks: [] };
  const streak = weekStreak(practice.weeks, easternToday());
  return (
    <section className={`${card} flex flex-col gap-3`} aria-labelledby="practice-title">
      <h2 id="practice-title" className="text-lg font-medium text-ink">
        Your practice
      </h2>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-sand-light p-3">
          <p className="text-2xl font-medium text-brand">{streak}</p>
          <p className="text-sm text-ink/70">{streak === 1 ? "week in a row" : "weeks in a row"}</p>
        </div>
        <div className="rounded-xl bg-sand-light p-3">
          <p className="text-2xl font-medium text-brand">{practice.classes}</p>
          <p className="text-sm text-ink/70">{practice.classes === 1 ? "live class taken" : "live classes taken"}</p>
        </div>
      </div>
      <p className="text-sm text-ink/70">
        {streak > 0 ? "Take a live class each week to keep your streak going." : "Take a live class this week to start a streak."}
      </p>
      <div className="flex flex-wrap gap-4 text-sm font-medium">
        <Link href="/app/classes" className="inline-flex items-center gap-1 text-brand underline underline-offset-4">
          <Icon name="video" className="h-4 w-4" />
          Live classes
        </Link>
        <Link href="/app/library?favorites=1" className="inline-flex items-center gap-1 text-brand underline underline-offset-4">
          <Icon name="heart" className="h-4 w-4" />
          Your favorite classes
        </Link>
      </div>
    </section>
  );
}
