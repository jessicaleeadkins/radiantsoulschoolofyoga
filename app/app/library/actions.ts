"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Adds a library class to your favorites, or takes it off. */
export async function setFavorite(classId: string, favorite: boolean): Promise<Result> {
  if (!UUID.test(String(classId))) return { ok: false, error: "We couldn't find that class." };
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const { error } = favorite
    ? await supabase.from("library_favorites").insert({ user_id: user.id, class_id: classId })
    : await supabase.from("library_favorites").delete().eq("user_id", user.id).eq("class_id", classId);
  if (error && error.code !== "23505") {
    console.error("setFavorite failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  revalidatePath("/app/library");
  return { ok: true };
}

/** An on-demand class played long enough to count toward the practice streak. Once a day per class. */
export async function logLibraryPractice(classId: string, minutes: number): Promise<Result> {
  if (!UUID.test(String(classId))) return { ok: false, error: "We couldn't find that class." };
  const mins = Math.max(1, Math.min(300, Math.round(Number(minutes) || 0)));
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const { error } = await supabase.from("library_practices").insert({ user_id: user.id, class_id: classId, minutes: mins });
  if (error && error.code !== "23505") {
    console.error("logLibraryPractice failed", error.code, error.message);
    return { ok: false, error: "We couldn't count that practice." };
  }
  revalidatePath("/app", "layout");
  return { ok: true };
}
