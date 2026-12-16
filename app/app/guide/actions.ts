"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { WHATS_NEW } from "@/lib/guide";

type Result = { ok: true } | { ok: false; error: string };
const SIGN_IN_AGAIN: Result = { ok: false, error: "Please sign in again." };
const TRY_AGAIN: Result = { ok: false, error: "We couldn't save that. Please try again." };

async function me() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

/** Ticks a Getting started item by hand, or unticks it. */
export async function markGuideItem(key: string, done: boolean): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return SIGN_IN_AGAIN;
  const k = String(key ?? "");
  if (!/^[a-z_]{1,30}$/.test(k)) return { ok: false, error: "That item isn't in your guide." };
  const { data, error } = await supabase.from("profiles").select("guide_done").eq("id", user.id).single();
  if (error || !data) return failed("markGuideItem read", error);
  const now = new Set(data.guide_done ?? []);
  if (done) now.add(k);
  else now.delete(k);
  const { error: saveError } = await supabase.from("profiles").update({ guide_done: [...now].slice(0, 40) }).eq("id", user.id);
  if (saveError) return failed("markGuideItem", saveError);
  revalidatePath("/app", "layout");
  revalidatePath("/teach", "layout");
  return { ok: true };
}

/** Shows or hides the Getting started card on Home. The full list stays under More. */
export async function setGuideHidden(hidden: boolean): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return SIGN_IN_AGAIN;
  const { error } = await supabase.from("profiles").update({ guide_hidden: Boolean(hidden) }).eq("id", user.id);
  if (error) return failed("setGuideHidden", error);
  revalidatePath("/app", "layout");
  revalidatePath("/teach", "layout");
  return { ok: true };
}

/** Records that the tour or the What's new note was finished or skipped, so it doesn't show again. */
export async function finishTour(kind: "welcome" | "whats_new"): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return SIGN_IN_AGAIN;
  // Someone who has just had the full tour doesn't need the What's new note as well.
  const values =
    kind === "welcome" ? { welcome_seen_at: new Date().toISOString(), whats_new_seen: WHATS_NEW } : { whats_new_seen: WHATS_NEW };
  const { error } = await supabase.from("profiles").update(values).eq("id", user.id);
  if (error) return failed("finishTour", error);
  return { ok: true };
}

/** Starts the tour again on the next screen. */
export async function replayTour(): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return SIGN_IN_AGAIN;
  const { error } = await supabase.from("profiles").update({ welcome_seen_at: null }).eq("id", user.id);
  if (error) return failed("replayTour", error);
  revalidatePath("/app", "layout");
  revalidatePath("/teach", "layout");
  return { ok: true };
}

function failed(where: string, error: { code?: string; message: string } | null): Result {
  console.error(`guide: ${where} failed`, error?.code, error?.message);
  return TRY_AGAIN;
}
