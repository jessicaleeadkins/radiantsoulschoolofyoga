"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { pickedCategory } from "@/lib/trainings";
import { createServerClient } from "@/lib/supabase/server";
import { ONLY_TEACHERS, isStaffRoleName, whoAmI } from "@/lib/staff";
import { assignmentError, assignmentFields, contentSchema, lessonUrl, optionalInt } from "@/lib/content-input";

type Result = { ok: true; placed?: number } | { ok: false; error: string };
type Client = Awaited<ReturnType<typeof createServerClient>>;
const TRY_AGAIN = "We couldn't save that. Please try again.";

function failed(where: string, error: { code?: string; message: string }): Result {
  console.error(`${where} failed`, error.code, error.message);
  return { ok: false, error: TRY_AGAIN };
}

function refresh() {
  revalidatePath("/teach/bank", "layout");
  revalidatePath("/teach/content");
  revalidatePath("/teach/modules", "layout");
  revalidatePath("/app/training", "layout");
}

async function staff(supabase: Client) {
  const me = await whoAmI(supabase);
  return me && isStaffRoleName(me.role) ? me : null;
}

async function nextSort(supabase: Client, moduleId: string): Promise<number> {
  const [lessons, assignments] = await Promise.all([
    supabase.from("lessons").select("sort").eq("module_id", moduleId),
    supabase.from("assignments").select("sort").eq("module_id", moduleId),
  ]);
  const sorts = [...(lessons.data ?? []), ...(assignments.data ?? [])].map((r) => Number(r.sort) || 0);
  return Math.max(0, ...sorts) + 1;
}

const placeSchema = z.object({
  moduleIds: z.array(z.string().uuid()).min(1, "Tick at least one module.").max(60),
  categoryId200: z.preprocess((v) => (v === "" ? undefined : v), z.string().uuid().optional()),
  categoryId300: z.preprocess((v) => (v === "" ? undefined : v), z.string().uuid().optional()),
  creditMinutes: optionalInt(0, 600),
  track: z
    .string()
    .trim()
    .max(60, "Please keep the track name under 60 characters.")
    .optional()
    .transform((v) => v || null),
});

/** Put a bank item into more modules. Each new copy goes at the end of its module. */
export async function placeFromBank(bankId: string, input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await staff(supabase);
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const parsed = placeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;

  const { data: item } = await supabase.from("content_bank").select("*").eq("id", String(bankId)).maybeSingle();
  if (!item) return { ok: false, error: "That item isn't in the content bank any more. Refresh the page." };

  // Skip modules it's already in.
  const table = item.item_type === "lesson" ? "lessons" : "assignments";
  const { data: existing } =
    table === "lessons"
      ? await supabase.from("lessons").select("module_id").eq("bank_id", item.id)
      : await supabase.from("assignments").select("module_id").eq("bank_id", item.id);
  const already = new Set((existing ?? []).map((r) => r.module_id));
  const ids = [...new Set(v.moduleIds)].filter((id) => !already.has(id));
  if (ids.length === 0) return { ok: false, error: "It's already in those modules." };

  const { data: mods } = await supabase.from("modules").select("id, program").in("id", ids);
  if ((mods ?? []).length !== ids.length) return { ok: false, error: "One of those modules couldn't be found. Refresh and try again." };
  const programOf = new Map((mods ?? []).map((m) => [m.id, m.program]));
  const sorts = new Map<string, number>();
  for (const id of ids) sorts.set(id, await nextSort(supabase, id));

  const { error } =
    table === "lessons"
      ? await supabase.from("lessons").insert(
          ids.map((id) => ({
            module_id: id,
            bank_id: item.id,
            title: item.title,
            kind: item.lesson_kind!,
            url: item.url,
            body: item.body,
            summary: item.summary,
            content_note: item.content_note,
            track: programOf.get(id) === "300HR" ? v.track : null,
            sort: sorts.get(id)!,
            created_by: me.id,
          })),
        )
      : await supabase.from("assignments").insert(
          ids.map((id) => ({
            module_id: id,
            bank_id: item.id,
            title: item.title,
            kind: item.assignment_kind!,
            instructions: item.instructions,
            min_words: item.min_words,
            max_words: item.max_words,
            prompts: item.prompts,
            content_note: item.content_note,
            credit_minutes: v.creditMinutes ?? item.credit_minutes,
            category_id: pickedCategory(input, programOf.get(id)),
            track: programOf.get(id) === "300HR" ? v.track : null,
            sort: sorts.get(id)!,
          })),
        );
  if (error) return failed("placeFromBank", error);

  // A lecture's quiz comes along.
  if (table === "lessons" && Array.isArray(item.quiz) && item.quiz.length > 0) {
    const sync = await supabase.rpc("sync_bank_quiz", { p_bank: item.id });
    if (sync.error) return failed("placeFromBank quiz", sync.error);
  }
  refresh();
  return { ok: true, placed: ids.length };
}

/** Edit what students read. Every module it's placed in updates (the database passes it on). */
export async function updateBankItem(bankId: string, input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  if (!(await staff(supabase))) return { ok: false, error: ONLY_TEACHERS };
  const parsed = contentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;

  const { data: item } = await supabase.from("content_bank").select("item_type, lesson_kind").eq("id", String(bankId)).maybeSingle();
  if (!item) return { ok: false, error: "That item isn't in the content bank any more. Refresh the page." };
  if ((item.item_type === "assignment") !== (v.type === "assignment") || (v.type !== "assignment" && v.type !== item.lesson_kind)) {
    return { ok: false, error: "Change an item's type from a module's editor." };
  }

  let change;
  if (v.type === "assignment") {
    const invalid = assignmentError(v);
    if (invalid) return { ok: false, error: invalid };
    const { kind, ...fields } = assignmentFields(v);
    change = {
      title: v.title,
      assignment_kind: kind,
      ...fields,
      instructions: v.instructions,
      credit_minutes: v.creditMinutes ?? 0,
      content_note: v.contentNote,
    };
  } else {
    const checked = await lessonUrl(v);
    if (!checked.ok) return checked;
    change = { title: v.title, url: checked.url, body: v.type === "reading" ? v.body : null, summary: v.summary, content_note: v.contentNote };
  }
  const { error } = await supabase
    .from("content_bank")
    .update({ ...change, updated_at: new Date().toISOString() })
    .eq("id", String(bankId));
  if (error) return failed("updateBankItem", error);
  refresh();
  return { ok: true };
}

/** One module's copy stops following the bank: later edits there, or in the bank, no longer reach each other. */
export async function unlinkPlacement(table: "lessons" | "assignments", itemId: string): Promise<Result> {
  const supabase = await createServerClient();
  if (!(await staff(supabase))) return { ok: false, error: ONLY_TEACHERS };
  if (table !== "lessons" && table !== "assignments") return { ok: false, error: TRY_AGAIN };
  const { error } =
    table === "lessons"
      ? await supabase.from("lessons").update({ bank_id: null }).eq("id", String(itemId))
      : await supabase.from("assignments").update({ bank_id: null }).eq("id", String(itemId));
  if (error) return failed("unlinkPlacement", error);
  refresh();
  return { ok: true };
}

/** Take an item out of the bank. The modules it's in keep their copies, with students' work. */
export async function deleteBankItem(bankId: string): Promise<Result> {
  const supabase = await createServerClient();
  if (!(await staff(supabase))) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase.from("content_bank").delete().eq("id", String(bankId));
  if (error) return failed("deleteBankItem", error);
  refresh();
  return { ok: true };
}
