"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { labCategory } from "@/lib/labs";
import { labSchema } from "@/lib/labs-schema";
import { isStaffRoleName, ONLY_TEACHERS, whoAmI } from "@/lib/staff";

type Result = { ok: true } | { ok: false; error: string };
type Supabase = Awaited<ReturnType<typeof createServerClient>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAVE_FAILED = "We couldn't save that. Please try again.";

async function staff() {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  return isStaffRoleName(me?.role) ? supabase : null;
}

function failed(where: string, error: { code?: string; message: string }): { ok: false; error: string } {
  if (error.code === "23514" && /marked present/.test(error.message)) return { ok: false, error: error.message };
  console.error(`${where} failed`, error.code, error.message);
  return { ok: false, error: SAVE_FAILED };
}

function refresh(id?: string) {
  revalidatePath("/teach/labs");
  if (id) revalidatePath(`/teach/labs/${id}`);
  revalidatePath("/app/hours");
}

/** The hours category for each chosen training; an error when one has none. */
async function categoriesFor(
  supabase: Supabase,
  trainings: string[],
): Promise<{ ok: true; rows: { program: string; category_id: string }[] } | { ok: false; error: string }> {
  const { data: cats } = await supabase.from("ya_categories").select("id, program, name, sort").in("program", trainings);
  const rows: { program: string; category_id: string }[] = [];
  for (const program of trainings) {
    const category_id = labCategory(cats ?? [], program);
    if (!category_id) return { ok: false, error: `${program} has no hours categories yet. Add them in Curriculum → Trainings.` };
    rows.push({ program, category_id });
  }
  return { ok: true, rows };
}

/** A new Asana Lab, counting toward the chosen trainings' hours. */
export async function createLab(input: Record<string, unknown>): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await staff();
  if (!supabase) return { ok: false, error: ONLY_TEACHERS };
  const parsed = labSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;
  const cats = await categoriesFor(supabase, v.trainings);
  if (!cats.ok) return { ok: false, error: cats.error };
  const id = crypto.randomUUID();
  const { error } = await supabase.from("session_blocks").insert({
    id,
    title: v.title,
    held_on: v.heldOn,
    minutes: v.minutes,
    block_type: "asana_lab",
    cohort_id: v.cohortId,
    guests: v.guests,
    note: v.note,
  });
  if (error) return failed("createLab", error);
  const { error: catError } = await supabase.from("block_categories").insert(cats.rows.map((r) => ({ block_id: id, ...r })));
  if (catError) {
    await supabase.from("session_blocks").delete().eq("id", id);
    return failed("createLab categories", catError);
  }
  refresh();
  return { ok: true, id };
}

/** Change a lab's details. Its trainings decide whose hours it counts in. */
export async function updateLab(id: string, input: Record<string, unknown>): Promise<Result> {
  const supabase = await staff();
  if (!supabase) return { ok: false, error: ONLY_TEACHERS };
  if (!UUID.test(id)) return { ok: false, error: "We couldn't find that lab." };
  const parsed = labSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;
  const cats = await categoriesFor(supabase, v.trainings);
  if (!cats.ok) return { ok: false, error: cats.error };
  const { error } = await supabase
    .from("session_blocks")
    .update({ title: v.title, held_on: v.heldOn, minutes: v.minutes, cohort_id: v.cohortId, guests: v.guests, note: v.note })
    .eq("id", id);
  if (error) return failed("updateLab", error);
  const { error: delError } = await supabase.from("block_categories").delete().eq("block_id", id);
  if (delError) return failed("updateLab categories", delError);
  const { error: catError } = await supabase.from("block_categories").insert(cats.rows.map((r) => ({ block_id: id, ...r })));
  if (catError) return failed("updateLab categories", catError);
  refresh(id);
  return { ok: true };
}

/** Who was there: everyone ticked is present, everyone else isn't. */
export async function saveAttendance(id: string, present: string[]): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const supabase = await staff();
  if (!supabase) return { ok: false, error: ONLY_TEACHERS };
  if (!UUID.test(id) || !Array.isArray(present) || present.some((p) => typeof p !== "string" || !UUID.test(p))) {
    return { ok: false, error: "We couldn't read that list. Please try again." };
  }
  const want = new Set(present);
  const { data: now, error: readError } = await supabase.from("attendance").select("user_id").eq("block_id", id);
  if (readError) return failed("saveAttendance", readError);
  const had = new Set((now ?? []).map((a) => a.user_id));
  const gone = [...had].filter((u) => !want.has(u));
  const added = [...want].filter((u) => !had.has(u));
  if (gone.length) {
    const { error } = await supabase.from("attendance").delete().eq("block_id", id).in("user_id", gone);
    if (error) return failed("saveAttendance", error);
  }
  if (added.length) {
    const { error } = await supabase.from("attendance").insert(added.map((user_id) => ({ block_id: id, user_id })));
    if (error) return failed("saveAttendance", error);
  }
  refresh(id);
  return { ok: true, count: want.size };
}

/** Delete a lab; its students' hours from it go too. */
export async function deleteLab(id: string): Promise<Result> {
  const supabase = await staff();
  if (!supabase) return { ok: false, error: ONLY_TEACHERS };
  if (!UUID.test(id)) return { ok: false, error: "We couldn't find that lab." };
  const { error } = await supabase.from("session_blocks").delete().eq("id", id);
  if (error) return failed("deleteLab", error);
  refresh();
  return { ok: true };
}
