// Pure helpers for the training section. No I/O.

/** A module is open from its date (school time zone) onward; unscheduled modules stay closed. */
export function isModuleOpen(opensOn: string | null, today: string): boolean {
  return opensOn !== null && opensOn <= today;
}

export function opensLabel(opensOn: string | null): string {
  if (!opensOn) return "Not scheduled yet";
  const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${opensOn}T00:00:00Z`),
  );
  return `Opens ${day}`;
}

export function moduleProgress(lessons: { id: string }[], doneIds: Set<string>) {
  return { done: lessons.filter((l) => doneIds.has(l.id)).length, total: lessons.length };
}

export function nextLesson<T extends { id: string; sort: number }>(lessons: T[], doneIds: Set<string>): T | null {
  return [...lessons].sort((a, b) => a.sort - b.sort).find((l) => !doneIds.has(l.id)) ?? null;
}

/** The newest submission for each assignment. */
export function latestByAssignment<T extends { assignment_id: string; created_at: string }>(subs: T[]): Map<string, T> {
  const latest = new Map<string, T>();
  for (const s of subs) {
    const current = latest.get(s.assignment_id);
    if (!current || s.created_at > current.created_at) latest.set(s.assignment_id, s);
  }
  return latest;
}

export const SUBMISSION_LABEL: Record<string, string> = {
  submitted: "With your teacher",
  passed: "Passed",
  needs_revision: "Needs a revision",
};

/** Where a student stands across their released assignments. */
export function summarizeAssignments(assignments: { id: string }[], latest: Map<string, { status: string }>) {
  const summary = { total: assignments.length, passed: 0, waiting: 0, needsRevision: 0, notStarted: 0 };
  for (const a of assignments) {
    const status = latest.get(a.id)?.status;
    if (status === "passed") summary.passed++;
    else if (status === "submitted") summary.waiting++;
    else if (status === "needs_revision") summary.needsRevision++;
    else summary.notStarted++;
  }
  return summary;
}

/** A released module opens for students in its program and for teachers browsing the coursework. */
export function canOpenModule(
  mod: { program: string; opens_on: string | null },
  viewer: { program: string | null; role: string },
  today: string,
): boolean {
  const staff = viewer.role === "teacher" || viewer.role === "admin";
  return (staff || mod.program === viewer.program) && isModuleOpen(mod.opens_on, today);
}

/**
 * Lessons a student can't open yet: everything after the first lecture (in lesson order)
 * whose quiz they haven't passed. Passing a quiz marks its lecture done.
 */
export function lockedLessons<T extends { id: string; sort: number }>(lessons: T[], quizIds: Set<string>, doneIds: Set<string>): Set<string> {
  const locked = new Set<string>();
  let blocked = false;
  for (const l of [...lessons].sort((a, b) => a.sort - b.sort)) {
    if (blocked) locked.add(l.id);
    else if (quizIds.has(l.id) && !doneIds.has(l.id)) blocked = true;
  }
  return locked;
}
