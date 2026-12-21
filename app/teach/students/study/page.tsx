import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { todayInSchoolTz } from "@/lib/practice";
import { isLapsed, sortForTeachers, type StudyRow } from "@/lib/study";
import { AddBreakForm, RemoveBreakButton } from "./BreakForms";
import { card, cardFlush, muted, pageTitle, sectionTitle } from "@/components/ui";
import { getTrainings } from "@/lib/trainings-data";
import { activeTrainings, labelMap } from "@/lib/trainings";

export const metadata = { title: "Study streaks" };

const fmt = (d: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

/** Each trainee's study streak, with anyone who has gone quiet at the top, and the scheduled breaks. */
export default async function StudyStreaksPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const today = todayInSchoolTz(new Date());
  const trainings = await getTrainings();
  const shortName = labelMap(trainings, true);
  const [{ data: overview }, { data: breaks }] = await Promise.all([
    supabase.rpc("study_overview"),
    supabase.from("training_breaks").select("id, program, starts_on, ends_on, label").gte("ends_on", today).order("starts_on"),
  ]);
  const rows: StudyRow[] = ((overview ?? []) as {
    user_id: string;
    full_name: string | null;
    program: string | null;
    weeks: number | null;
    last_day: string | null;
    this_week: number | null;
    on_break: boolean | null;
  }[]).map((r) => ({
    userId: r.user_id,
    name: r.full_name || "Trainee",
    program: r.program,
    weeks: r.weeks ?? 0,
    lastDay: r.last_day,
    thisWeek: r.this_week ?? 0,
    onBreak: Boolean(r.on_break),
  }));
  const sorted = sortForTeachers(rows, today);
  const lapsed = sorted.filter((r) => isLapsed(r, today)).length;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/teach/students" className="text-brand underline-offset-4 hover:underline">
        ← Students
      </Link>
      <div>
        <h1 className={pageTitle}>Study streaks</h1>
        <p className={muted}>
          Weeks in a row with study: lessons, quizzes, assignments, hours, Coach and readings.{" "}
          {lapsed > 0 ? `${lapsed} ${lapsed === 1 ? "trainee hasn't" : "trainees haven't"} studied in two weeks or more; they're at the top.` : "Everyone has studied in the last two weeks."}
        </p>
      </div>

      {sorted.length === 0 ? (
        <p className={card}>No trainees yet.</p>
      ) : (
        <ul className={`${cardFlush} divide-y divide-sand-light overflow-hidden`}>
          {sorted.map((r) => {
            const quiet = isLapsed(r, today);
            return (
              <li key={r.userId}>
                <Link href={`/teach/students/${r.userId}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-sand-light">
                  <span className="min-w-0">
                    <span className="block font-medium text-brand">{r.name}</span>
                    <span className={`text-sm ${quiet ? "font-medium text-red-800" : "text-ink/60"}`}>
                      {r.onBreak
                        ? "On a training break"
                        : r.lastDay
                          ? `Last studied ${fmt(r.lastDay)}${quiet ? " · check in" : ""}`
                          : "No study yet · check in"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm text-ink/70">
                    <span className="block font-medium text-ink">{r.weeks} {r.weeks === 1 ? "week" : "weeks"}</span>
                    {r.thisWeek} {r.thisWeek === 1 ? "day" : "days"} this week
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <section className={`${card} flex flex-col gap-4`} aria-labelledby="breaks-title">
        <div>
          <h2 id="breaks-title" className={sectionTitle}>
            Training breaks
          </h2>
          <p className={muted}>Study streaks hold through a scheduled break, so nobody loses theirs over a holiday.</p>
        </div>
        {(breaks ?? []).length > 0 && (
          <ul className="flex flex-col divide-y divide-sand-light">
            {(breaks ?? []).map((b) => {
              const label = b.label || "Break";
              return (
                <li key={b.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    <span className="block font-medium">{label}</span>
                    <span className="text-sm text-ink/60">
                      {fmt(b.starts_on)}–{fmt(b.ends_on)} · {b.program ? (shortName[b.program] ?? b.program) : "Every training"}
                    </span>
                  </span>
                  <RemoveBreakButton id={b.id} label={`${label}, ${fmt(b.starts_on)}`} />
                </li>
              );
            })}
          </ul>
        )}
        <AddBreakForm trainings={activeTrainings(trainings).map((t) => ({ code: t.code, shortName: t.shortName }))} />
      </section>
    </div>
  );
}
