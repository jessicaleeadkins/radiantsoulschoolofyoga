"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import { toEmbedUrl } from "@/lib/embeds";
import { assignmentError, assignmentFields, contentSchema as schema, lessonUrl, optionalInt, type ContentInput } from "@/lib/content-input";
import { ONLY_TEACHERS, isStaffRoleName, whoAmI } from "@/lib/staff";
import { movedOrder, movedToPosition } from "@/lib/training";
import { pickedCategory } from "@/lib/trainings";

export type Result = { ok: true } | { ok: false; error: string };

const TRACKS_300_ONLY = "Elective tracks are only for the 300HR program.";

/** Elective tracks belong to 300HR modules only. */
async function trackAllowed(supabase: Awaited<ReturnType<typeof createServerClient>>, moduleId: string, track: string | null) {
  if (!track) return true;
  const { data: mod } = await supabase.from("modules").select("program").eq("id", moduleId).maybeSingle();
  return mod?.program === "300HR";
}

const addTargets = z.object({
  // Every module the new item goes into. Empty saves it to the content bank only.
  moduleIds: z.array(z.string().uuid()).max(60).default([]),
  // Each training has its own hours categories, so an assignment placed in both picks one for each.
  categoryId200: z.preprocess((v) => (v === "" ? undefined : v), z.string().uuid().optional()),
  categoryId300: z.preprocess((v) => (v === "" ? undefined : v), z.string().uuid().optional()),
});

type Supabase = Awaited<ReturnType<typeof createServerClient>>;

/** The bank row for a new item: what students read, the same in every module it is placed in. */
function bankRow(v: ContentInput, url: string | null, me: string) {
  if (v.type === "assignment") {
    const { kind, ...fields } = assignmentFields(v);
    return {
      item_type: "assignment",
      title: v.title,
      assignment_kind: kind,
      ...fields,
      instructions: v.instructions,
      credit_minutes: v.creditMinutes ?? 0,
      content_note: v.contentNote,
      created_by: me,
    };
  }
  return {
    item_type: "lesson",
    title: v.title,
    lesson_kind: v.type,
    url,
    body: v.type === "reading" ? v.body : null,
    summary: v.summary,
    content_note: v.contentNote,
    created_by: me,
  };
}

/** Next free step number in each module, so new items go at the end. */
async function nextSorts(supabase: Supabase, moduleIds: string[]) {
  const out = new Map<string, number>();
  for (const id of moduleIds) out.set(id, await nextSort(supabase, id));
  return out;
}

/**
 * Add a lesson or assignment. Written once into the content bank and placed in every module picked
 * (or none, to place it later). Extra work for one student goes straight into one module, outside the bank.
 */
export async function addContent(input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const targets = addTargets.safeParse(input);
  if (!targets.success) return { ok: false, error: "Pick the modules again and try once more." };
  const moduleIds = [...new Set(targets.data.moduleIds.length ? targets.data.moduleIds : v.moduleId ? [v.moduleId] : [])];

  const invalid = assignmentError(v);
  if (invalid) return { ok: false, error: invalid };
  const checked = await lessonUrl(v);
  if (!checked.ok) return checked;

  if (v.onlyFor) {
    if (moduleIds.length !== 1) return { ok: false, error: "Pick one module for this student's extra work." };
    return addOneOff(supabase, v, moduleIds[0], checked.url, me!.id);
  }

  const { data: mods } = moduleIds.length
    ? await supabase.from("modules").select("id, program").in("id", moduleIds)
    : { data: [] as { id: string; program: string }[] };
  if ((mods ?? []).length !== moduleIds.length) return { ok: false, error: "One of those modules couldn't be found. Refresh and try again." };
  const programOf = new Map((mods ?? []).map((m) => [m.id, m.program]));
  if (v.track && ![...programOf.values()].includes("300HR")) return { ok: false, error: TRACKS_300_ONLY };
  const legacyCategory = v.type === "assignment" ? (v.categoryId ?? null) : null;
  // One category per training; a single-module form may still send the older single "categoryId".
  const categoryFor = (program: string | undefined) =>
    pickedCategory(input, program) ?? (moduleIds.length === 1 ? legacyCategory : null) ?? null;

  const { data: bank, error: bankError } = await supabase.from("content_bank").insert(bankRow(v, checked.url, me!.id) as never).select("id").single();
  if (bankError || !bank) return failed(bankError ?? { message: "no bank row", code: "" });

  if (moduleIds.length > 0) {
    const sorts = await nextSorts(supabase, moduleIds);
    // One insert for every module, so the item lands everywhere or nowhere.
    const { error } =
      v.type === "assignment"
        ? await supabase.from("assignments").insert(
            moduleIds.map((id) => ({
              module_id: id,
              bank_id: bank.id,
              title: v.title,
              ...assignmentFields(v),
              instructions: v.instructions,
              due_on: v.dueOn,
              credit_minutes: v.creditMinutes ?? 0,
              category_id: categoryFor(programOf.get(id)),
              content_note: v.contentNote,
              // Elective tracks are a 300HR thing; 200HR placements ignore it.
              track: programOf.get(id) === "300HR" ? v.track : null,
              sort: sorts.get(id)!,
            })) as never,
          )
        : await supabase.from("lessons").insert(
            moduleIds.map((id) => ({
              module_id: id,
              bank_id: bank.id,
              title: v.title,
              kind: v.type,
              url: checked.url,
              body: v.type === "reading" ? v.body : null,
              content_note: v.contentNote,
              summary: v.summary,
              track: programOf.get(id) === "300HR" ? v.track : null,
              sort: sorts.get(id)!,
              created_by: me!.id,
            })) as never,
          );
    if (error) {
      await supabase.from("content_bank").delete().eq("id", bank.id);
      return failed(error);
    }
  }
  revalidatePath("/teach/content");
  revalidatePath("/teach/bank");
  revalidatePath("/app/training", "layout");
  return { ok: true };
}

/** Extra work for one student: one module, not shared through the bank. */
async function addOneOff(supabase: Supabase, v: ContentInput, moduleId: string, url: string | null, me: string): Promise<Result> {
  if (!(await trackAllowed(supabase, moduleId, v.track))) return { ok: false, error: TRACKS_300_ONLY };
  const sort = await nextSort(supabase, moduleId);
  const { error } =
    v.type === "assignment"
      ? await supabase.from("assignments").insert({
          module_id: moduleId,
          title: v.title,
          ...assignmentFields(v),
          instructions: v.instructions,
          due_on: v.dueOn,
          credit_minutes: v.creditMinutes ?? 0,
          category_id: v.categoryId ?? null,
          content_note: v.contentNote,
          track: v.track,
          only_for: v.onlyFor,
          sort,
        })
      : await supabase.from("lessons").insert({
          module_id: moduleId,
          title: v.title,
          kind: v.type,
          url,
          body: v.type === "reading" ? v.body : null,
          content_note: v.contentNote,
          summary: v.summary,
          track: v.track,
          only_for: v.onlyFor,
          sort,
          created_by: me,
        });
  if (error) return failed(error);
  revalidatePath("/teach/content");
  revalidatePath("/app/training", "layout");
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
  if (!v.moduleId) return { ok: false, error: "Pick a module." };
  if (!(await trackAllowed(supabase, v.moduleId, v.track))) return { ok: false, error: TRACKS_300_ONLY };

  // A placement from the content bank: the database passes what students read on to the bank and its other modules.
  if (v.type === "assignment") {
    const invalid = assignmentError(v);
    if (invalid) return { ok: false, error: invalid };
    const { error } = await supabase
      .from("assignments")
      .update({
        module_id: v.moduleId,
        title: v.title,
        ...assignmentFields(v),
        instructions: v.instructions,
        due_on: v.dueOn,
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
  revalidatePath("/teach/bank");
  revalidatePath("/teach/modules", "layout");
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

  // A lecture from the content bank: save the quiz there and copy it to every module it is placed in.
  const { data: lesson } = await supabase.from("lessons").select("bank_id").eq("id", String(lessonId)).maybeSingle();
  if (lesson?.bank_id) {
    const quiz = clean.map((c) => ({ prompt: c.prompt, options: c.options, correct: c.correct, explanation: c.explanation }));
    const up = await supabase.from("content_bank").update({ quiz, updated_at: new Date().toISOString() } as never).eq("id", lesson.bank_id);
    if (up.error) return failed(up.error);
    const sync = await supabase.rpc("sync_bank_quiz" as never, { p_bank: lesson.bank_id } as never);
    if (sync.error) return failed(sync.error);
    revalidatePath("/teach/content");
    revalidatePath("/teach/modules", "layout");
    revalidatePath("/app/training", "layout");
    return { ok: true };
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

const FREE_LIMIT = "Up to 5 videos can be free at once. Make another one members-only first.";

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
  if (error) return error.code === "23514" ? { ok: false, error: FREE_LIMIT } : failed(error);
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
  if (error) return error.code === "23514" ? { ok: false, error: FREE_LIMIT } : failed(error);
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
const ASSIGNMENT_KINDS = ["essay", "reading", "guided"] as const;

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
      if (kind === "guided") {
        const { data: a } = await supabase.from("assignments").select("prompts").eq("id", itemId).maybeSingle();
        if (!Array.isArray(a?.prompts) || a.prompts.length === 0) {
          return { ok: false, error: "A guided reflection needs its prompts. Open Edit to add them and change the type together." };
        }
      }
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
