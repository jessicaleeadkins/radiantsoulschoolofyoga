"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

/** Adds the signed-in person to the teacher training interest list; teachers are told in their bell. */
export async function registerInterest(program: string): Promise<Result> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const which = program === "300HR" ? "300HR" : "200HR";
  const { error } = await supabase.from("ytt_interest").insert({ user_id: user.id, program: which });
  // Already on the list is fine.
  if (error && error.code !== "23505") {
    console.error("registerInterest failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  revalidatePath("/app", "layout");
  return { ok: true };
}
