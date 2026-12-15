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

export type PathStep<L, A> = { type: "lesson"; item: L } | { type: "assignment"; item: A };

/** A module's lessons and assignments as one path, in the order the teacher set. */
export function modulePath<L extends { sort: number }, A extends { sort: number }>(lessons: L[], assignments: A[]): PathStep<L, A>[] {
  const steps: PathStep<L, A>[] = [
    ...lessons.map((item) => ({ type: "lesson" as const, item })),
    ...assignments.map((item) => ({ type: "assignment" as const, item })),
  ];
  // Stable sort keeps lessons ahead of assignments when two share a number.
  return steps.sort((a, b) => a.item.sort - b.item.sort);
}

/**
 * The module's items after moving one up or down a place, renumbered 1, 2, 3…
 * Null when it can't move (already first or last, or not in the list).
 */
export function movedOrder<T extends { id: string; sort: number }>(items: T[], id: string, direction: "up" | "down"): T[] | null {
  const ordered = [...items].sort((a, b) => a.sort - b.sort);
  const i = ordered.findIndex((x) => x.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ordered.length) return null;
  [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
  return ordered.map((x, n) => ({ ...x, sort: n + 1 }));
}

export type StepRef = { type: "lesson" | "assignment"; id: string };

/** The step that follows `id` on the module's path, or null when it's the last. */
export function stepAfter<L extends { id: string; sort: number }, A extends { id: string; sort: number }>(
  lessons: L[],
  assignments: A[],
  id: string,
): StepRef | null {
  const path = modulePath(lessons, assignments);
  const i = path.findIndex((p) => p.item.id === id);
  const next = i >= 0 ? path[i + 1] : undefined;
  return next ? { type: next.type, id: next.item.id } : null;
}

export function stepHref(step: StepRef): string {
  return `/app/training/${step.type}/${step.id}`;
}

/**
 * Whether a lesson or assignment is meant for this student: shared items, their own extras,
 * and in a module with elective tracks, only the track they follow (every track until one is chosen).
 */
export function forStudent(
  item: { module_id: string; track?: string | null; only_for?: string | null },
  userId: string,
  choices: Map<string, string>,
): boolean {
  if (item.only_for && item.only_for !== userId) return false;
  const chosen = choices.get(item.module_id);
  return !item.track || !chosen || chosen === item.track;
}

/**
 * The module's items after moving one to a typed step number (clamped to the first and last), renumbered 1, 2, 3…
 * Null when it doesn't move or isn't in the list.
 */
export function movedToPosition<T extends { id: string; sort: number }>(items: T[], id: string, position: number): T[] | null {
  const ordered = [...items].sort((a, b) => a.sort - b.sort);
  const from = ordered.findIndex((x) => x.id === id);
  if (from < 0 || !Number.isFinite(position)) return null;
  const to = Math.min(Math.max(Math.round(position), 1), ordered.length) - 1;
  if (to === from) return null;
  const [item] = ordered.splice(from, 1);
  ordered.splice(to, 0, item);
  return ordered.map((x, n) => ({ ...x, sort: n + 1 }));
}
