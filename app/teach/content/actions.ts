"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import { isCanvaShortlink, toEmbedUrl } from "@/lib/embeds";
import { ONLY_TEACHERS, isStaffRoleName, whoAmI } from "@/lib/staff";
import { movedOrder, movedToPosition } from "@/lib/training";

export type Result = { ok: true } | { ok: false; error: string };

const base = {
  // An elective pathway inside the module (e.g. "Kundalini"); students who chose another track don't see it.
  track: z
    .string()
    .trim()
    .max(60, "Please keep the track name under 60 characters.")
    .optional()
    .transform((v) => v || null),
  // Only this student sees the item (an extra or make-up). Set when adding; it doesn't change on edit.
  onlyFor: z.preprocess((v) => (v === "" ? undefined : v), z.string().uuid().optional()).transform((v) => v ?? null),
  // No length limit: teachers write as much as the lesson needs. The module page shows the first two lines.
  summary: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || null),
  moduleId: z.string().uuid("Pick a module."),
  title: z.string().trim().min(1, "Add a title.").max(200, "Please keep the title under 200 characters."),
  contentNote: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => v || null),
};
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A whole number from a form field; blank means "not set". */
function optionalInt(min: number, max: number) {
  return z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number({ invalid_type_error: "Please enter a whole number." }).int("Please enter a whole number.").min(min).max(max).optional(),
  );
}

const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("youtube"), url: z.string().trim(), ...base }),
  z.object({ type: z.literal("canva"), url: z.string().trim(), ...base }),
  z.object({ type: z.literal("link"), url: z.string().trim().url("That doesn't look like a web link."), ...base }),
  z.object({ type: z.literal("reading"), body: z.string().trim().min(1, "Add the reading text.").max(50000), ...base }),
  z.object({
    type: z.literal("assignment"),
    assignmentKind: z.enum(["essay", "reading"]).default("essay"),
    instructions: z.string().trim().max(10000).default(""),
    dueOn: z
      .string()
      .optional()
      .transform((v) => (v && DATE.test(v) ? v : null)),
    minWords: optionalInt(1, 5000),
    maxWords: optionalInt(1, 20000),
    creditMinutes: optionalInt(0, 600),
    categoryId: z.preprocess((v) => (v === "" ? undefined : v), z.string().uuid().optional()),
    ...base,
  }),
]);

/** canva.link short links redirect to the design; follow one hop and keep the clean view link. */
async function resolveCanva(url: string): Promise<string> {
  let target = url;
  if (isCanvaShortlink(url)) {
    try {
      const res = await fetch(url, { redirect: "manual" });
      target = res.headers.get("location") ?? url;
    } catch {
      return url;
    }
  }
  try {
    const u = new URL(target);
    return `${u.origin}${u.pathname}`;
  } catch {
    return target;
  }
}

type Parsed = z.infer<typeof schema>;

/** The link a lesson stores, checked the same way whether it is added or edited. */
async function lessonUrl(v: Parsed): Promise<{ ok: true; url: string | null } | { ok: false; error: string }> {
  if (v.type === "youtube") {
    if (!toEmbedUrl("youtube", v.url)) return { ok: false, error: "That doesn't look like a YouTube link." };
    return { ok: true, url: v.url };
  }
  if (v.type === "canva") {
    const url = await resolveCanva(v.url);
    if (!toEmbedUrl("canva", url)) {
      return {
        ok: false,
        error: "That Canva link can't be shown here. In Canva choose Share, set it to anyone with the link can view, and copy that link.",
      };
    }
    return { ok: true, url };
  }
  if (v.type === "link") return { ok: true, url: v.url };
  return { ok: true, url: null };
}

const TRACKS_300_ONLY = "Elective tracks are only for the 300HR program.";

/** Elective tracks belong to 300HR modules only. */
async function trackAllowed(supabase: Awaited<ReturnType<typeof createServerClient>>, moduleId: string, track: string | null) {
  if (!track) return true;
  const { data: mod } = await supabase.from("modules").select("program").eq("id", moduleId).maybeSingle();
  return mod?.program === "300HR";
}

export async function addContent(input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (!(await trackAllowed(supabase, v.moduleId, v.track))) return { ok: false, error: TRACKS_300_ONLY };

  if (v.type === "assignment") {
    if (v.minWords && v.maxWords && v.minWords > v.maxWords) {
      return { ok: false, error: "The minimum words can't be more than the maximum." };
    }
    const { error } = await supabase.from("assignments").insert({
      module_id: v.moduleId,
      title: v.title,
      kind: v.assignmentKind,
      instructions: v.instructions,
      due_on: v.dueOn,
      min_words: v.minWords ?? null,
      max_words: v.maxWords ?? null,
      credit_minutes: v.creditMinutes ?? 0,
      category_id: v.categoryId ?? null,
      content_note: v.contentNote,
      track: v.track,
      only_for: v.onlyFor,
      sort: await nextSort(supabase, v.moduleId),
    });
    if (error) return failed(error);
    revalidatePath("/teach/content");
    return { ok: true };
  }

  const checked = await lessonUrl(v);
  if (!checked.ok) return checked;
  const url = checked.url;

  const { error } = await supabase.from("lessons").insert({
    module_id: v.moduleId,
    title: v.title,
    kind: v.type,
    url,
    body: v.type === "reading" ? v.body : null,
    content_note: v.contentNote,
    summary: v.summary,
    track: v.track,
    only_for: v.onlyFor,
    sort: await nextSort(supabase, v.moduleId),
    created_by: me!.id,
  });
  if (error) return failed(error);

  revalidatePath("/teach/content");
  return { ok: true };
}

/** Edit a lesson or assignment in place: same checks as adding, and it keeps its place in the module. */
export async function updateContent(itemId: string, input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (!(await trackAllowed(supabase, v.moduleId, v.track))) return { ok: false, error: TRACKS_300_ONLY };

  if (v.type === "assignment") {
    if (v.minWords && v.maxWords && v.minWords > v.maxWords) {
      return { ok: false, error: "The minimum words can't be more than the maximum." };
    }
    const { error } = await supabase
      .from("assignments")
      .update({
        module_id: v.moduleId,
        title: v.title,
        kind: v.assignmentKind,
        instructions: v.instructions,
        due_on: v.dueOn,
        min_words: v.minWords ?? null,
        max_words: v.maxWords ?? null,
        credit_minutes: v.creditMinutes ?? 0,
        category_id: v.categoryId ?? null,
        content_note: v.contentNote,
        track: v.track,
      })
      .eq("id", itemId);
    if (error) return failed(error);
  } else {
    const checked = await lessonUrl(v);
    if (!checked.ok) return checked;
    const { error } = await supabase
      .from("lessons")
      .update({
        module_id: v.moduleId,
        title: v.title,
        kind: v.type,
        url: checked.url,
        body: v.type === "reading" ? v.body : null,
        content_note: v.contentNote,
        summary: v.summary,
        track: v.track,
      })
      .eq("id", itemId);
    if (error) return failed(error);
  }
  revalidatePath("/teach/content");
  revalidatePath("/app/training", "layout");
  return { ok: true };
}

export async function setContentPublished(table: "lessons" | "assignments", itemId: string, published: boolean): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  if (table !== "lessons" && table !== "assignments") return { ok: false, error: "We couldn't save that. Please try again." };
  const { error } = await supabase.from(table).update({ published: Boolean(published) }).eq("id", itemId);
  if (error) return failed(error);
  revalidatePath("/teach/content");
  revalidatePath("/app/training", "layout");
  return { ok: true };
}

const HAS_STUDENT_WORK =
  "Students have already sent work for this, so it can't be deleted. Hide it instead to keep their work and hours.";

/** Delete a lesson (its progress and quiz go with it) or an assignment no student has answered. */
export async function deleteContent(table: "lessons" | "assignments", itemId: string): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  if (table !== "lessons" && table !== "assignments") return { ok: false, error: "We couldn't delete that. Please try again." };

  if (table === "assignments") {
    const { data: work } = await supabase.from("submissions").select("id").eq("assignment_id", itemId).limit(1);
    if ((work ?? []).length > 0) return { ok: false, error: HAS_STUDENT_WORK };
  }
  const { error } =
    table === "lessons"
      ? await supabase.from("lessons").delete().eq("id", itemId)
      : await supabase.from("assignments").delete().eq("id", itemId);
  // The database keeps answered assignments too, in case work arrived after the check above.
  if (error?.code === "23503") return { ok: false, error: HAS_STUDENT_WORK };
  if (error) return failed(error);
  revalidatePath("/teach/content");
  revalidatePath("/app/training", "layout");
  return { ok: true };
}

type QuizQuestionInput = { prompt: string; options: string[]; correctIndex: number; explanation?: string | null };

/** Replace a lecture's quiz. An empty list removes it (the lecture goes back to "Mark as done"). */
export async function saveQuiz(lessonId: string, input: QuizQuestionInput[]): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  const list = Array.isArray(input) ? input : [];
  if (list.length > 20) return { ok: false, error: "Please keep a quiz to 20 questions or fewer." };

  const clean = [];
  for (const [i, raw] of list.entries()) {
    const n = i + 1;
    const prompt = String(raw?.prompt ?? "").trim();
    const options = (Array.isArray(raw?.options) ? raw.options : []).map((o) => String(o).trim()).filter(Boolean);
    if (!prompt) return { ok: false, error: `Question ${n} needs a question.` };
    if (options.length < 2) return { ok: false, error: `Question ${n} needs at least 2 answers.` };
    if (options.length > 6) return { ok: false, error: `Question ${n} can have at most 6 answers.` };
    const correct = Number(raw?.correctIndex);
    if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) {
      return { ok: false, error: `Question ${n}: pick which answer is right.` };
    }
    clean.push({ id: crypto.randomUUID(), prompt, options, correct, explanation: String(raw?.explanation ?? "").trim() || null, sort: n });
  }

  const del = await supabase.from("lesson_quiz_questions").delete().eq("lesson_id", lessonId);
  if (del.error) return failed(del.error);
  if (clean.length > 0) {
    const q = await supabase
      .from("lesson_quiz_questions")
      .insert(clean.map((c) => ({ id: c.id, lesson_id: lessonId, prompt: c.prompt, options: c.options, sort: c.sort })));
    if (q.error) return failed(q.error);
    const k = await supabase
      .from("lesson_quiz_keys")
      .insert(clean.map((c) => ({ question_id: c.id, correct_index: c.correct, explanation: c.explanation })));
    if (k.error) return failed(k.error);
  }
  revalidatePath("/teach/content");
  revalidatePath("/app/training", "layout");
  return { ok: true };
}

const librarySchema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(200, "Please keep the title under 200 characters."),
  url: z.string().trim(),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => v || null),
  durationMinutes: optionalInt(1, 300),
  style: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((v) => v || null),
  access: z.enum(["free", "members"]).default("members"),
});

/** A class for the video library (classes only, not school lectures). */
export async function addLibraryClass(input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };

  const parsed = librarySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (!toEmbedUrl("youtube", v.url)) return { ok: false, error: "That doesn't look like a YouTube link." };

  const { error } = await supabase.from("library_classes").insert({
    title: v.title,
    url: v.url,
    description: v.description,
    duration_minutes: v.durationMinutes ?? null,
    style: v.style,
    access: v.access,
    created_by: me!.id,
  });
  if (error) return failed(error);
  revalidatePath("/teach/library");
  revalidatePath("/app/library");
  return { ok: true };
}

const libraryEditSchema = librarySchema
  .pick({ title: true, description: true, durationMinutes: true, style: true })
  .extend({
    url: z.string().trim().optional(),
    access: z.enum(["free", "members"]).optional(),
  });

export async function updateLibraryClass(classId: string, input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  const parsed = libraryEditSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (v.url && !toEmbedUrl("youtube", v.url)) return { ok: false, error: "That doesn't look like a YouTube link." };
  const { error } = await supabase
    .from("library_classes")
    .update({
      title: v.title,
      description: v.description,
      duration_minutes: v.durationMinutes ?? null,
      style: v.style,
      ...(v.url ? { url: v.url } : {}),
      ...(v.access ? { access: v.access } : {}),
    })
    .eq("id", classId);
  if (error) return failed(error);
  revalidatePath("/teach/library");
  revalidatePath("/app/library");
  return { ok: true };
}

export async function setLibraryPublished(classId: string, published: boolean): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase.from("library_classes").update({ published: Boolean(published) }).eq("id", classId);
  if (error) return failed(error);
  revalidatePath("/teach/library");
  revalidatePath("/app/library");
  return { ok: true };
}

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** Lessons and assignments share one order per module, so a new item goes after the last of either. */
async function nextSort(supabase: Client, moduleId: string): Promise<number> {
  const [lessons, assignments] = await Promise.all([
    supabase.from("lessons").select("sort").eq("module_id", moduleId),
    supabase.from("assignments").select("sort").eq("module_id", moduleId),
  ]);
  const sorts = [...(lessons.data ?? []), ...(assignments.data ?? [])].map((r) => Number(r.sort) || 0);
  return Math.max(0, ...sorts) + 1;
}

/** Move a lesson or assignment one place up or down the module's path. */
export async function moveModuleItem(moduleId: string, itemId: string, direction: "up" | "down"): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  if (direction !== "up" && direction !== "down") return { ok: false, error: "Please pick up or down." };

  const [lessons, assignments] = await Promise.all([
    supabase.from("lessons").select("id, sort").eq("module_id", moduleId),
    supabase.from("assignments").select("id, sort").eq("module_id", moduleId),
  ]);
  const loadError = lessons.error ?? assignments.error;
  if (loadError) return failed(loadError);
  const items = [
    ...(lessons.data ?? []).map((r) => ({ id: r.id, sort: r.sort, table: "lessons" as const })),
    ...(assignments.data ?? []).map((r) => ({ id: r.id, sort: r.sort, table: "assignments" as const })),
  ];
  const before = new Map(items.map((i) => [i.id, i.sort]));
  const moved = movedOrder(items, itemId, direction);
  if (!moved) {
    if (!before.has(itemId)) return { ok: false, error: "We couldn't find that item in this module." };
    return { ok: false, error: direction === "up" ? "That's already at the top." : "That's already at the bottom." };
  }

  for (const item of moved) {
    if (before.get(item.id) === item.sort) continue;
    const { error } =
      item.table === "lessons"
        ? await supabase.from("lessons").update({ sort: item.sort }).eq("id", item.id)
        : await supabase.from("assignments").update({ sort: item.sort }).eq("id", item.id);
    if (error) return failed(error);
  }
  revalidatePath(`/teach/modules/${moduleId}`);
  revalidatePath("/app/training", "layout");
  return { ok: true };
}

/** Move a step straight to the number typed for it; the rest renumber around it. */
export async function moveModuleItemTo(moduleId: string, itemId: string, position: number): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  if (!Number.isFinite(Number(position))) return { ok: false, error: "Please type a step number." };

  const [lessons, assignments] = await Promise.all([
    supabase.from("lessons").select("id, sort").eq("module_id", moduleId),
    supabase.from("assignments").select("id, sort").eq("module_id", moduleId),
  ]);
  const loadError = lessons.error ?? assignments.error;
  if (loadError) return failed(loadError);
  const items = [
    ...(lessons.data ?? []).map((r) => ({ id: r.id, sort: r.sort, table: "lessons" as const })),
    ...(assignments.data ?? []).map((r) => ({ id: r.id, sort: r.sort, table: "assignments" as const })),
  ];
  const before = new Map(items.map((i) => [i.id, i.sort]));
  if (!before.has(itemId)) return { ok: false, error: "We couldn't find that item in this module." };
  const moved = movedToPosition(items, itemId, Number(position));
  if (!moved) return { ok: true };

  for (const item of moved) {
    if (before.get(item.id) === item.sort) continue;
    const { error } =
      item.table === "lessons"
        ? await supabase.from("lessons").update({ sort: item.sort }).eq("id", item.id)
        : await supabase.from("assignments").update({ sort: item.sort }).eq("id", item.id);
    if (error) return failed(error);
  }
  revalidatePath(`/teach/modules/${moduleId}`);
  revalidatePath("/app/training", "layout");
  return { ok: true };
}

/**
 * Move a step into another module, as its last step. Student progress, submissions and quizzes stay
 * with it. Moving to the other training clears what belongs to one training: an assignment's hours
 * category and an elective track.
 */
export async function moveItemToModule(table: "lessons" | "assignments", itemId: string, toModuleId: string): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  if (table !== "lessons" && table !== "assignments") return { ok: false, error: "We couldn't find that item." };

  const item =
    table === "lessons"
      ? await supabase.from("lessons").select("id, module_id").eq("id", itemId).maybeSingle()
      : await supabase.from("assignments").select("id, module_id").eq("id", itemId).maybeSingle();
  if (item.error) return failed(item.error);
  if (!item.data) return { ok: false, error: "We couldn't find that item." };
  const fromId = item.data.module_id;
  if (fromId === toModuleId) return { ok: false, error: "It's already in that module." };

  const [{ data: from }, { data: to }, lessons, assignments] = await Promise.all([
    supabase.from("modules").select("id, program").eq("id", fromId).maybeSingle(),
    supabase.from("modules").select("id, program").eq("id", toModuleId).maybeSingle(),
    supabase.from("lessons").select("sort").eq("module_id", toModuleId),
    supabase.from("assignments").select("sort").eq("module_id", toModuleId),
  ]);
  if (!to) return { ok: false, error: "We couldn't find that module." };
  const loadError = lessons.error ?? assignments.error;
  if (loadError) return failed(loadError);
  const last = Math.max(0, ...[...(lessons.data ?? []), ...(assignments.data ?? [])].map((r) => r.sort ?? 0));
  const otherTraining = from?.program !== to.program;

  const { error } =
    table === "lessons"
      ? await supabase
          .from("lessons")
          .update({ module_id: to.id, sort: last + 1, ...(otherTraining ? { track: null } : {}) })
          .eq("id", itemId)
      : await supabase
          .from("assignments")
          .update({ module_id: to.id, sort: last + 1, ...(otherTraining ? { category_id: null, track: null } : {}) })
          .eq("id", itemId);
  if (error) return failed(error);
  revalidatePath(`/teach/modules/${fromId}`);
  revalidatePath(`/teach/modules/${to.id}`);
  revalidatePath("/teach/content");
  revalidatePath("/app/training", "layout");
  return { ok: true };
}

const LESSON_KINDS = ["canva", "youtube", "reading", "link"] as const;
const ASSIGNMENT_KINDS = ["essay", "reading"] as const;

/** Rename a step or change its type from the module's list, without opening Edit. */
export async function quickEditItem(table: "lessons" | "assignments", itemId: string, change: { title?: string; kind?: string }): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };

  const update: { title?: string; kind?: string } = {};
  if (change.title !== undefined) {
    const title = String(change.title).trim();
    if (!title) return { ok: false, error: "Please give it a title." };
    if (title.length > 200) return { ok: false, error: "Please keep the title under 200 characters." };
    update.title = title;
  }

  if (change.kind !== undefined) {
    if (table === "assignments") {
      const kind = ASSIGNMENT_KINDS.find((k) => k === change.kind);
      if (!kind) return { ok: false, error: "Please pick a type." };
      update.kind = kind;
    } else {
      const kind = LESSON_KINDS.find((k) => k === change.kind);
      if (!kind) return { ok: false, error: "Please pick a type." };
      const { data: lesson } = await supabase.from("lessons").select("url, body").eq("id", itemId).maybeSingle();
      if (!lesson) return { ok: false, error: "We couldn't find that step." };
      if (kind === "reading" && !lesson.body) {
        return { ok: false, error: "A text lesson needs its text. Open Edit to add it and change the type together." };
      }
      if (kind === "youtube" && !toEmbedUrl("youtube", lesson.url ?? "")) {
        return { ok: false, error: "That type needs a YouTube link. Open Edit to change the link and the type together." };
      }
      if (kind === "canva" && !toEmbedUrl("canva", lesson.url ?? "")) {
        return { ok: false, error: "That type needs a Canva link. Open Edit to change the link and the type together." };
      }
      if (kind === "link" && !lesson.url) {
        return { ok: false, error: "That type needs a link. Open Edit to add it and change the type together." };
      }
      update.kind = kind;
    }
  }
  if (Object.keys(update).length === 0) return { ok: true };

  const { error } =
    table === "lessons"
      ? await supabase.from("lessons").update(update as { title?: string; kind?: (typeof LESSON_KINDS)[number] }).eq("id", itemId)
      : await supabase.from("assignments").update(update as { title?: string; kind?: (typeof ASSIGNMENT_KINDS)[number] }).eq("id", itemId);
  if (error) return failed(error);
  revalidatePath("/teach/content");
  revalidatePath("/app/training", "layout");
  return { ok: true };
}

const moduleSchema = z.object({
  title: z.string().trim().min(1, "Please give the module a title.").max(120, "Please keep the title under 120 characters."),
  description: z
    .string()
    .trim()
    .max(1000, "Please keep the description under 1,000 characters.")
    .optional()
    .transform((s) => s || null),
});

/** Save a module's title and description. Open dates are set per cohort in Curriculum. */
export async function updateModule(moduleId: string, input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  const parsed = moduleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;

  const { error } = await supabase
    .from("modules")
    .update({ title: v.title, description: v.description })
    .eq("id", moduleId);
  if (error) return failed(error);
  revalidatePath("/teach/content");
  revalidatePath(`/teach/modules/${moduleId}`);
  revalidatePath("/app/training", "layout");
  return { ok: true };
}

function failed(error: { code?: string; message: string }): Result {
  console.error("content action failed", error.code, error.message);
  return { ok: false, error: "We couldn't save that. Please try again." };
}
