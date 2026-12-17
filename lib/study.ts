// The teacher's study list: who has lapsed, who is steady.

export type StudyRow = { userId: string; name: string; program: string | null; weeks: number; lastDay: string | null; thisWeek: number; onBreak: boolean };

/** Days between two YYYY-MM-DD dates. */
function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
}

/** No study for two weeks or more (or never), and not on a scheduled break. */
export function isLapsed(r: StudyRow, today: string): boolean {
  if (r.onBreak) return false;
  return !r.lastDay || daysBetween(r.lastDay, today) >= 14;
}

/** Lapsed first (longest gap first), then everyone else by name. */
export function sortForTeachers(rows: StudyRow[], today: string): StudyRow[] {
  return [...rows].sort((a, b) => {
    const la = isLapsed(a, today);
    const lb = isLapsed(b, today);
    if (la !== lb) return la ? -1 : 1;
    if (la) return (a.lastDay ?? "") < (b.lastDay ?? "") ? -1 : (a.lastDay ?? "") > (b.lastDay ?? "") ? 1 : 0;
    return a.name.localeCompare(b.name);
  });
}
