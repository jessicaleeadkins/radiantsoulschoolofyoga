// Practice and study streaks, counted in weeks by the database (public.my_streaks).

export type Streaks = {
  /** Classes taken, live and on demand. */
  classes: number;
  practice: { weeks: number; thisWeek: number; goal: number | null };
  /** Trainees, graduates and teachers only. */
  study: { weeks: number; thisWeek: number; goal: number | null; onBreak: boolean } | null;
};

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const goalOf = (v: unknown) => (v === null || v === undefined ? null : num(v) || null);

export function readStreaks(json: unknown): Streaks {
  const r = (json && typeof json === "object" ? json : {}) as Record<string, unknown>;
  const p = (r.practice ?? {}) as Record<string, unknown>;
  const s = r.study && typeof r.study === "object" ? (r.study as Record<string, unknown>) : null;
  return {
    classes: num(r.classes),
    practice: { weeks: num(p.weeks), thisWeek: num(p.this_week), goal: goalOf(p.goal) },
    study: s ? { weeks: num(s.weeks), thisWeek: num(s.this_week), goal: goalOf(s.goal), onBreak: s.on_break === true } : null,
  };
}

export const weeksLabel = (n: number) => `${n} ${n === 1 ? "week" : "weeks"} in a row`;

/** "2 of 3 this week", or "2 this week" without a goal. */
export function thisWeekLabel(done: number, goal: number | null, noun: [string, string]) {
  const word = done === 1 ? noun[0] : noun[1];
  return goal ? `${done} of ${goal} ${goal === 1 ? noun[0] : noun[1]} this week` : `${done} ${word} this week`;
}

/** On-demand practice counts once it has played this long: 10 minutes, or most of a shorter class. */
export function secondsToCount(durationSeconds: number | null): number {
  if (!durationSeconds || durationSeconds <= 0) return 600;
  return Math.max(60, Math.min(600, Math.round(durationSeconds * 0.8)));
}
