"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { trainingCode, trainingSchema, type TrainingInput } from "@/lib/trainings-schema";
import { hasTuitionSettings, makeTrainingCode } from "@/lib/trainings";
import { ONLY_ADMINS, whoAmI } from "@/lib/staff";

type Result = { ok: true } | { ok: false; error: string };
const SAVE_FAILED = "We couldn't save that. Please try again.";
const NOT_FOUND = "We couldn't find that training.";

async function admin() {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  return me?.role === "admin" ? supabase : null;
}

// Trainings show up on almost every page (menus, pickers, labels).
const refresh = () => revalidatePath("/", "layout");

function parse(input: Record<string, unknown>): { ok: true; v: TrainingInput } | { ok: false; error: string } {
  const parsed = trainingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  return { ok: true, v: parsed.data };
}

/** Add a training at the end of the list. Its code comes from the short name and never changes. */
export async function addTraining(input: Record<string, unknown>): Promise<Result> {
  const supabase = await admin();
  if (!supabase) return { ok: false, error: ONLY_ADMINS };
  const p = parse(input);
  if (!p.ok) return { ok: false, error: p.error };
  const v = p.v;
  const { data: existing } = await supabase.from("trainings").select("code, sort");
  const code = makeTrainingCode(
    v.shortName,
    (existing ?? []).map((t) => t.code),
  );
  const sort = Math.max(0, ...(existing ?? []).map((t) => t.sort)) + 1;
  const { error } = await supabase.from("trainings").insert({
    code,
    name: v.name,
    short_name: v.shortName,
    kind: v.kind,
    pacing: v.pacing,
    hours: v.hours,
    ce_hours: v.ceHours,
    price_cents: v.price,
    member_percent: v.memberPercent,
    description: v.description,
    open_for_signup: v.openForSignup,
    sort,
  });
  if (error) {
    console.error("addTraining failed", error.code, error.message);
    return { ok: false, error: SAVE_FAILED };
  }
  refresh();
  return { ok: true };
}

export async function updateTraining(code: string, input: Record<string, unknown>): Promise<Result> {
  const supabase = await admin();
  if (!supabase) return { ok: false, error: ONLY_ADMINS };
  if (!trainingCode.safeParse(code).success) return { ok: false, error: NOT_FOUND };
  const p = parse(input);
  if (!p.ok) return { ok: false, error: p.error };
  const v = p.v;
  // The two teacher trainings are priced on the Payments page, so their price fields aren't on this form.
  const price = hasTuitionSettings(code) ? {} : { price_cents: v.price, member_percent: v.memberPercent };
  const { data, error } = await supabase
    .from("trainings")
    .update({
      name: v.name,
      short_name: v.shortName,
      kind: v.kind,
      pacing: v.pacing,
      hours: v.hours,
      ce_hours: v.ceHours,
      description: v.description,
      open_for_signup: v.openForSignup,
      ...price,
    })
    .eq("code", code)
    .select("code")
    .maybeSingle();
  if (error || !data) {
    console.error("updateTraining failed", error?.code, error?.message);
    return { ok: false, error: error ? SAVE_FAILED : NOT_FOUND };
  }
  refresh();
  return { ok: true };
}

/** Archive a training (it leaves pickers and sign-up; people and records keep it), or bring it back. */
export async function setTrainingArchived(code: string, archived: boolean): Promise<Result> {
  const supabase = await admin();
  if (!supabase) return { ok: false, error: ONLY_ADMINS };
  if (!trainingCode.safeParse(code).success) return { ok: false, error: NOT_FOUND };
  if (archived && hasTuitionSettings(code))
    return {
      ok: false,
      error: "The 200-hour and 300-hour trainings can't be archived.",
    };
  const { error } = await supabase
    .from("trainings")
    .update({
      archived_at: archived ? new Date().toISOString() : null,
      ...(archived ? { open_for_signup: false } : {}),
    })
    .eq("code", code);
  if (error) {
    console.error("setTrainingArchived failed", error.code, error.message);
    return { ok: false, error: SAVE_FAILED };
  }
  refresh();
  return { ok: true };
}

/** Delete a training nothing uses yet (made by mistake). Anything in use is archived instead. */
export async function deleteTraining(code: string): Promise<Result> {
  const supabase = await admin();
  if (!supabase) return { ok: false, error: ONLY_ADMINS };
  if (!trainingCode.safeParse(code).success || hasTuitionSettings(code)) return { ok: false, error: NOT_FOUND };
  const { error } = await supabase.from("trainings").delete().eq("code", code);
  if (error) {
    console.error("deleteTraining failed", error.code, error.message);
    return {
      ok: false,
      error: error.code === "23503" ? "This training already has modules, groups, people or records. Archive it instead." : SAVE_FAILED,
    };
  }
  refresh();
  return { ok: true };
}

/** Move a training up or down the list (the order pickers and menus show). */
export async function moveTraining(code: string, direction: "up" | "down"): Promise<Result> {
  const supabase = await admin();
  if (!supabase) return { ok: false, error: ONLY_ADMINS };
  const { data: rows } = await supabase.from("trainings").select("code, sort, name").order("sort").order("name");
  const list = rows ?? [];
  const i = list.findIndex((t) => t.code === code);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return { ok: true };
  [list[i], list[j]] = [list[j], list[i]];
  for (const [n, t] of list.entries()) {
    if (t.sort === n + 1) continue;
    const { error } = await supabase
      .from("trainings")
      .update({ sort: n + 1 })
      .eq("code", t.code);
    if (error) {
      console.error("moveTraining failed", error.code, error.message);
      return { ok: false, error: SAVE_FAILED };
    }
  }
  refresh();
  return { ok: true };
}
