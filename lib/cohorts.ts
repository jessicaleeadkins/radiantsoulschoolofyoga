// Cohorts share one curriculum per program; each has its own module dates.
import { shiftDate } from "@/lib/school";

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

/** Another cohort's module dates, moved so they start on `toStart`. */
export function shiftSchedule<T extends { module_id: string; opens_on: string }>(
  dates: T[],
  fromStart: string | null,
  toStart: string,
): { module_id: string; opens_on: string }[] {
  if (dates.length === 0) return [];
  const anchor = fromStart ?? [...dates].map((d) => d.opens_on).sort()[0];
  const gap = daysBetween(anchor, toStart);
  return dates.map((d) => ({ module_id: d.module_id, opens_on: shiftDate(d.opens_on, gap) }));
}

/** The cohort to show: the one asked for if it's in this program, else the program's newest. */
export function pickCohort<T extends { id: string; program: string; starts_on: string | null }>(
  cohorts: T[],
  program: string,
  asked: string | undefined,
): T | null {
  const mine = cohorts.filter((c) => c.program === program);
  return (
    mine.find((c) => c.id === asked) ??
    [...mine].sort((a, b) => (b.starts_on ?? "").localeCompare(a.starts_on ?? ""))[0] ??
    null
  );
}
