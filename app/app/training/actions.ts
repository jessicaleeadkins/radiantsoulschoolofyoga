"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import { latestByAssignment } from "@/lib/training";
import { countWords, DEFAULT_ESSAY_MAX_WORDS, wordLimitError } from "@/lib/words";
import { answersError, answersFor, answersToDb, composeBody, readPrompts } from "@/lib/guided";

export type Result = { ok: true } | { ok: false; error: string };

export async function setLessonDone(lessonId: string, done: boolean): Promise<Result> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };

  if (done) {
    const { error } = await supabase.from("lesson_progress").insert({ user_id: user.id, lesson_id: lessonId });
    if (error && error.code !== "23505") return { ok: false, error: "We couldn't save that. Please try again." };
  } else {
    const { error } = await supabase.from("lesson_progress").delete().eq("user_id", user.id).eq("lesson_id", lessonId);
    if (error) return { ok: false, error: "We couldn't save that. Please try again." };
  }
  revalidatePath("/app/training", "layout");
  return { ok: true };
}

export type QuizResult =
  | { ok: true; score: number; total: number; passed: boolean; wrong: string[] }
  | { ok: false; error: string };

/** Grade a lecture quiz on the server. Passing (80%+) marks the lecture done and opens what follows. */
export async function submitQuiz(lessonId: string, answers: number[]): Promise<QuizResult> {
  if (!Array.isArray(answers) || answers.length === 0 || answers.some((a) => !Number.isInteger(a) || a < 0)) {
    return { ok: false, error: "Answer every question, then check your answers." };
  }
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("submit_quiz", { p_lesson: lessonId, p_answers: answers });
  if (error || !data) {
    console.error("submitQuiz failed", error?.code, error?.message);
    return { ok: false, error: "We couldn't check your answers. Please try again." };
  }
  const r = data as { score: number; total: number; passed: boolean; wrong: string[] };
  if (r.passed) revalidatePath("/app/training", "layout");
  return { ok: true, score: r.score, total: r.total, passed: r.passed, wrong: r.wrong ?? [] };
}

const submissionSchema = z.object({
  assignmentId: z.string().uuid(),
  body: z.string().trim().max(200000, "That's a little long. Please trim it.").default(""),
  // A guided reflection: one answer per prompt, by prompt id.
  answers: z.record(z.string().max(40), z.string().max(30000, "That answer is a little long. Please trim it.")).optional(),
  requestId: z.string().uuid("Something went wrong. Please reload the page and try again."),
});

export async function submitAssignment(input: unknown): Promise<Result> {
  const parsed = submissionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };

  // A double-tap sends the same requestId twice: the second one is already saved.
  const { data: same } = await supabase.from("submissions").select("id").eq("request_id", v.requestId).maybeSingle();
  if (same) return { ok: true };

  const { data: assignment } = await supabase
    .from("assignments")
    .select("kind, min_words, max_words, prompts")
    .eq("id", v.assignmentId)
    .maybeSingle();
  let body = v.body;
  let answers: ReturnType<typeof answersToDb> | null = null;
  const prompts = readPrompts(assignment?.prompts);
  if (assignment?.kind === "guided" && prompts.length > 0) {
    const byId = v.answers ?? {};
    const problem = answersError(prompts, byId);
    if (problem) return { ok: false, error: problem.message };
    const list = answersFor(prompts, byId);
    body = composeBody(list);
    answers = answersToDb(list);
  } else {
    if (!body) return { ok: false, error: "Write something before you send it." };
    const maxWords = assignment?.max_words ?? (assignment?.kind === "essay" ? DEFAULT_ESSAY_MAX_WORDS : null);
    const tooShort = wordLimitError(countWords(body), assignment?.min_words ?? null, maxWords);
    if (tooShort) return { ok: false, error: tooShort };
  }

  const { data: mine } = await supabase
    .from("submissions")
    .select("assignment_id, status, created_at")
    .eq("assignment_id", v.assignmentId)
    .eq("user_id", user.id);
  const latest = latestByAssignment(mine ?? []).get(v.assignmentId);
  if (latest?.status === "submitted") return { ok: false, error: "This is already with your teacher." };
  if (latest?.status === "passed") return { ok: false, error: "This assignment has already passed." };

  const { error } = await supabase.from("submissions").insert({
    assignment_id: v.assignmentId,
    user_id: user.id,
    body,
    answers,
    status: "submitted",
    request_id: v.requestId,
  });
  if (error && error.code !== "23505") {
    console.error("submitAssignment failed", error.code, error.message);
    return { ok: false, error: "We couldn't send that. Please try again." };
  }
  revalidatePath("/app/training", "layout");
  return { ok: true };
}
