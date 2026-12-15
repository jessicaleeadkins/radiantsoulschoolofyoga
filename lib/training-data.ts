import type { createServerClient } from "@/lib/supabase/server";
import type { ProgramCode } from "@/lib/programs";
import { forStudent, isModuleOpen, latestByAssignment, lockedLessons, moduleProgress } from "@/lib/training";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** A student's view of their program: modules with open state, lessons, assignments and progress. */
export async function loadTraining(supabase: Client, userId: string, program: ProgramCode, today: string) {
  const [modules, lessons, assignments, progress, submissions, quizzes, schedule, tracks] = await Promise.all([
    supabase.from("modules").select("id, number, title, description, opens_on").eq("program", program).order("number"),
    supabase.from("lessons").select("id, module_id, title, kind, sort, summary, track, only_for").eq("published", true).order("sort"),
    supabase.from("assignments").select("id, module_id, title, kind, due_on, sort, track, only_for").eq("published", true).order("sort"),
    supabase.from("lesson_progress").select("lesson_id").eq("user_id", userId),
    supabase.from("submissions").select("assignment_id, status, created_at").eq("user_id", userId),
    supabase.from("lesson_quiz_questions").select("lesson_id"),
    moduleDates(supabase, userId),
    supabase.from("track_choices").select("module_id, track").eq("user_id", userId),
  ]);
  // Their elective tracks, so extras for others and tracks they didn't choose stay out (staff can read everything).
  const choices = new Map((tracks.data ?? []).map((t) => [t.module_id, t.track]));
  const mine = <T extends { module_id: string; track: string | null; only_for: string | null }>(items: T[] | null) =>
    (items ?? []).filter((i) => forStudent(i, userId, choices));
  // Lectures with a quiz: they count as done once the quiz is passed, and lock what follows until then.
  const quizIds = new Set((quizzes.data ?? []).map((q) => q.lesson_id));

  const doneIds = new Set((progress.data ?? []).map((p) => p.lesson_id));
  const latest = latestByAssignment(submissions.data ?? []);

  return {
    doneIds,
    latest,
    quizIds,
    modules: (modules.data ?? []).map((raw) => {
      // Each cohort has its own dates: show this person's.
      const m = { ...raw, opens_on: schedule.get(raw.id) ?? null };
      const open = isModuleOpen(m.opens_on, today);
      // Staff can read every lesson; only show what this student would see.
      const moduleLessons = open ? mine(lessons.data).filter((l) => l.module_id === m.id) : [];
      const moduleAssignments = open ? mine(assignments.data).filter((a) => a.module_id === m.id) : [];
      return {
        ...m,
        open,
        lessons: moduleLessons,
        assignments: moduleAssignments,
        progress: moduleProgress(moduleLessons, doneIds),
        // One path: a quiz not yet passed locks every later lesson and assignment.
        locked: lockedLessons([...moduleLessons, ...moduleAssignments], quizIds, doneIds),
      };
    }),
  };
}

/** When each module opens for this person: their cohort's dates (graduates: always; teachers: the earliest cohort). */
export async function moduleDates(supabase: Client, userId: string): Promise<Map<string, string | null>> {
  const { data } = await supabase.rpc("module_dates_for", { p_user: userId });
  return new Map((data ?? []).map((d) => [d.module_id, d.opens_on]));
}
