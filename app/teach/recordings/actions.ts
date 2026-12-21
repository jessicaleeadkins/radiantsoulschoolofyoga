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

function refresh(moduleId: string) {
  revalidatePath(`/teach/modules/${moduleId}`);
  revalidatePath("/app/recordings");
  revalidatePath(`/app/training/${moduleId}`);
}

/** Add a recorded lecture to a module, at the end of its list. */
export async function addRecording(moduleId: string, input: Record<string, unknown>): Promise<Result> {
  const supabase = await staff();
  if (!supabase) return { ok: false, error: ONLY_TEACHERS };
  if (!UUID.test(String(moduleId))) return { ok: false, error: "We couldn't find that module." };
  const parsed = recordingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;
  const { data: last } = await supabase.from("lecture_recordings").select("sort").eq("module_id", moduleId).order("sort", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("lecture_recordings").insert({
    module_id: moduleId,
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
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  refresh(moduleId);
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
    .update({ title: v.title, description: v.description, url: v.url, minutes: v.minutes, category_id: v.categoryId, recorded_on: v.recordedOn, published: v.published })
    .eq("id", id)
    .select("module_id")
    .maybeSingle();
  if (error || !data) {
    console.error("updateRecording failed", error?.code, error?.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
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
  const { data: me } = await supabase.from("lecture_recordings").select("id, module_id, sort").eq("id", String(id)).maybeSingle();
  if (!me) return { ok: false, error: "We couldn't find that recording." };
  const { data: all } = await supabase.from("lecture_recordings").select("id, sort").eq("module_id", me.module_id).order("sort").order("created_at");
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
