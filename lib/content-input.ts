// The rules a lesson or assignment's form must meet, shared by the module editor and the content bank.
import { z } from "zod";
import { isCanvaShortlink, toEmbedUrl } from "@/lib/embeds";
import { promptsField, promptsToDb } from "@/lib/guided";

export const base = {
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
  // Required when adding to one module or editing; the add form may send several modules (moduleIds) or none.
  moduleId: z.preprocess((v) => (v === "" ? undefined : v), z.string().uuid("Pick a module.").optional()),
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
export function optionalInt(min: number, max: number) {
  return z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number({ invalid_type_error: "Please enter a whole number." }).int("Please enter a whole number.").min(min).max(max).optional(),
  );
}

export const contentSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("youtube"), url: z.string().trim(), ...base }),
  z.object({ type: z.literal("canva"), url: z.string().trim(), ...base }),
  z.object({ type: z.literal("link"), url: z.string().trim().url("That doesn't look like a web link."), ...base }),
  z.object({ type: z.literal("reading"), body: z.string().trim().min(1, "Add the reading text.").max(50000), ...base }),
  z.object({
    type: z.literal("assignment"),
    assignmentKind: z.enum(["essay", "reading", "guided"]).default("essay"),
    // A guided reflection's prompts, each with its own answer box and word limits.
    prompts: promptsField,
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

export type ContentInput = z.infer<typeof contentSchema>;

/** Checks an assignment's form across fields: limits the right way round, and prompts for a guided reflection. */
export function assignmentError(v: ContentInput): string | null {
  if (v.type !== "assignment") return null;
  if (v.minWords && v.maxWords && v.minWords > v.maxWords) return "The minimum words can't be more than the maximum.";
  if (v.assignmentKind === "guided" && v.prompts.length === 0) return "Add at least one prompt.";
  return null;
}

/** What an assignment stores for its kind: prompts for a guided reflection, and overall word limits otherwise. */
export function assignmentFields(v: Extract<ContentInput, { type: "assignment" }>) {
  const guided = v.assignmentKind === "guided";
  return {
    kind: v.assignmentKind,
    prompts: guided ? promptsToDb(v.prompts) : [],
    min_words: guided ? null : (v.minWords ?? null),
    max_words: guided ? null : (v.maxWords ?? null),
  };
}

/** The link a lesson stores, checked the same way whether it is added or edited. */
export async function lessonUrl(v: ContentInput): Promise<{ ok: true; url: string | null } | { ok: false; error: string }> {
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

