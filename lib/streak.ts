// Class streaks: weeks in a row with at least one live class, counted in the studio's time zone.

/** The Monday of the week a YYYY-MM-DD date falls in. */
export function weekOf(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - back);
  return d.toISOString().slice(0, 10);
}

/**
 * Weeks in a row, ending this week, or last week while this week has no class yet (so a streak isn't
 * lost on a Monday). `weeks` are the Mondays of weeks with a class, any order.
 */
export function weekStreak(weeks: string[], today: string): number {
  const have = new Set(weeks);
  const step = (monday: string, by: number) => {
    const d = new Date(`${monday}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + by * 7);
    return d.toISOString().slice(0, 10);
  };
  let week = weekOf(today);
  if (!have.has(week)) week = step(week, -1);
  let n = 0;
  while (have.has(week)) {
    n++;
    week = step(week, -1);
  }
  return n;
}
