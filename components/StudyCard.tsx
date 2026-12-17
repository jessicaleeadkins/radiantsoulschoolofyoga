import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { readStreaks, thisWeekLabel, weeksLabel } from "@/lib/streaks";
import { StreakBadge } from "@/components/PracticeCard";
import { card } from "@/components/ui";

/**
 * For trainees: weeks in a row with study (lessons, quizzes, assignments, hours, Coach, readings) and this
 * week's study days toward their goal. Scheduled training breaks never break it.
 */
export async function StudyCard() {
  const supabase = await createServerClient();
  const { data } = await supabase.rpc("my_streaks");
  const study = readStreaks(data).study;
  if (!study) return null;
  return (
    <section className={`${card} flex flex-col gap-3`} aria-labelledby="study-title">
      <h2 id="study-title" className="text-lg font-medium text-ink">
        Your study
      </h2>
      <div className="flex items-center gap-4">
        <StreakBadge weeks={study.weeks} done={study.thisWeek} goal={study.goal} icon="reading" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-ink">{study.weeks > 0 ? weeksLabel(study.weeks) : "Start a study streak this week"}</span>
          <span className="block text-sm text-ink/60">
            {study.onBreak ? "Training break this week: your streak is safe." : thisWeekLabel(study.thisWeek, study.goal, ["study day", "study days"])}
          </span>
          <span className="block text-sm text-ink/60">
            Lessons, quizzes, assignments, hours, Coach and readings all count.{" "}
            <Link href="/app/settings#goals" className="text-brand underline underline-offset-4">
              {study.goal ? "Change goal" : "Set a weekly goal"}
            </Link>
          </span>
        </span>
      </div>
    </section>
  );
}
