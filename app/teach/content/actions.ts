"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import { isCanvaShortlink, toEmbedUrl } from "@/lib/embeds";
import { ONLY_TEACHERS, isStaffRoleName, whoAmI } from "@/lib/staff";

export type Result = { ok: true } | { ok: false; error: string };

const base = {
  summary: z
    .string()
    .trim()
    .max(600, "Please keep the summary under 600 characters.")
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
    maxWords: optionalInt(1, 5000),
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

export async function addContent(input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;

  if (v.type === "assignment") {
    const { data: existing } = await supabase.from("assignments").select("id").eq("module_id", v.moduleId);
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
      sort: (existing?.length ?? 0) + 1,
    });
    if (error) return failed(error);
    revalidatePath("/teach/content");
    return { ok: true };
  }

  const checked = await lessonUrl(v);
  if (!checked.ok) return checked;
  const url = checked.url;

  const { data: existing } = await supabase.from("lessons").select("id").eq("module_id", v.moduleId);
  const { error } = await supabase.from("lessons").insert({
    module_id: v.moduleId,
    title: v.title,
    kind: v.type,
    url,
    body: v.type === "reading" ? v.body : null,
    content_note: v.contentNote,
    summary: v.summary,
    sort: (existing?.length ?? 0) + 1,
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

export async function setModuleOpensOn(moduleId: string, opensOn: string): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  if (opensOn && !DATE.test(opensOn)) return { ok: false, error: "Please pick a date." };

  const { error } = await supabase.from("modules").update({ opens_on: opensOn || null }).eq("id", moduleId);
  if (error) return failed(error);
  revalidatePath("/teach/content");
  return { ok: true };
}

function failed(error: { code?: string; message: string }): Result {
  console.error("content action failed", error.code, error.message);
  return { ok: false, error: "We couldn't save that. Please try again." };
}
