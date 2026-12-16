"use server";

import { createServerClient } from "@/lib/supabase/server";
import { DECK, review } from "@/lib/sanskrit";
import { easternToday } from "@/lib/pricing";

/** Save one flashcard answer and when the card comes back. */
export async function answerCard(term: string, gotIt: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!DECK.some((c) => c.term === term)) return { ok: false, error: "We don't know that card." };
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const { data: current } = await supabase
    .from("sanskrit_progress")
    .select("term, box, due_on, reviews")
    .eq("user_id", user.id)
    .eq("term", term)
    .maybeSingle();
  const next = review(current ?? null, term, gotIt, easternToday());
  const { error } = await supabase
    .from("sanskrit_progress")
    .upsert({ user_id: user.id, ...next, updated_at: new Date().toISOString() }, { onConflict: "user_id,term" });
  if (error) {
    console.error("answerCard failed", error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  return { ok: true };
}
