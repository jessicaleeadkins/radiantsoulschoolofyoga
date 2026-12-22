"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { recordingSchema } from "@/lib/recordings";
import { isStaffRoleName, ONLY_TEACHERS, whoAmI } from "@/lib/staff";

type Result = { ok: true } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function staff() {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  return isStaffRoleName(me?.role) ? supabase : null;
}

function refresh(moduleId: string | null) {
  revalidatePath("/teach/recordings");
  revalidatePath("/app/recordings");
  if (moduleId) {
    revalidatePath(`/teach/modules/${moduleId}`);
    revalidatePath(`/app/training/${moduleId}`);
  }
}

const SAVE_FAILED = "We couldn't save that. Please try again.";
/** The module must be in the chosen training (the database checks this too). */
function saveError(code?: string) {
  if (code === "23514") return "That module is in another training. Pick one of this training's modules, or none.";
  return code === "23503" ? "Pick a training from the list." : SAVE_FAILED;
}

/** Add a recorded lecture to a training (and a module, if it belongs to one), at the end of the list. */
export async function addRecording(input: Record<string, unknown>): Promise<Result> {
  const supabase = await staff();
  if (!supabase) return { ok: false, error: ONLY_TEACHERS };
  const parsed = recordingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;
  const { data: last } = await supabase.from("lecture_recordings").select("sort").eq("program", v.program).order("sort", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("lecture_recordings").insert({
    program: v.program,
    module_id: v.moduleId,
    title: v.title,
    description: v.description,
    url: v.url,
    minutes: v.minutes,
    category_id: v.categoryId,
    recorded_on: v.recordedOn,
    published: v.published,
    sort: (last?.sort ?? 0) + 1,
  });
  if (error) {
    console.error("addRecording failed", error.code, error.message);
    return { ok: false, error: saveError(error.code) };
  }
  refresh(v.moduleId);
  return { ok: true };
}

export async function updateRecording(id: string, input: Record<string, unknown>): Promise<Result> {
  const supabase = await staff();
  if (!supabase) return { ok: false, error: ONLY_TEACHERS };
  if (!UUID.test(String(id))) return { ok: false, error: "We couldn't find that recording." };
  const parsed = recordingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;
  const { data, error } = await supabase
    .from("lecture_recordings")
    .update({
      program: v.program,
      module_id: v.moduleId,
      title: v.title,
      description: v.description,
      url: v.url,
      minutes: v.minutes,
      category_id: v.categoryId,
      recorded_on: v.recordedOn,
      published: v.published,
    })
    .eq("id", id)
    .select("module_id")
    .maybeSingle();
  if (error || !data) {
    console.error("updateRecording failed", error?.code, error?.message);
    return { ok: false, error: saveError(error?.code) };
  }
  refresh(data.module_id);
  return { ok: true };
}

/** Remove a recording. Hours already logged from it stay, without the link. */
export async function deleteRecording(id: string): Promise<Result> {
  const supabase = await staff();
  if (!supabase) return { ok: false, error: ONLY_TEACHERS };
  if (!UUID.test(String(id))) return { ok: false, error: "We couldn't find that recording." };
  const { data, error } = await supabase.from("lecture_recordings").delete().eq("id", id).select("module_id").maybeSingle();
  if (error || !data) {
    console.error("deleteRecording failed", error?.code, error?.message);
    return { ok: false, error: "We couldn't remove that. Please try again." };
  }
  refresh(data.module_id);
  return { ok: true };
}

/** Move a recording up or down in its module's list. */
export async function moveRecording(id: string, direction: "up" | "down"): Promise<Result> {
  const supabase = await staff();
  if (!supabase) return { ok: false, error: ONLY_TEACHERS };
  const { data: me } = await supabase.from("lecture_recordings").select("id, program, module_id, sort").eq("id", String(id)).maybeSingle();
  if (!me) return { ok: false, error: "We couldn't find that recording." };
  // Reorder within the list it's shown in: its module's, or the training's recordings without a module.
  const base = supabase.from("lecture_recordings").select("id, sort").eq("program", me.program);
  const { data: all } = await (me.module_id ? base.eq("module_id", me.module_id) : base.is("module_id", null)).order("sort").order("created_at");
  const list = all ?? [];
  const i = list.findIndex((r) => r.id === me.id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return { ok: true };
  [list[i], list[j]] = [list[j], list[i]];
  for (const [n, r] of list.entries()) {
    if (r.sort !== n + 1) await supabase.from("lecture_recordings").update({ sort: n + 1 }).eq("id", r.id);
  }
  refresh(me.module_id);
  return { ok: true };
}
