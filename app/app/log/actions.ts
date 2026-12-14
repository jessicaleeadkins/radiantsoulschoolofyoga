"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { parsePracticeLog } from "@/lib/practice";

export type LogPracticeResult = { ok: true } | { ok: false; error: string };

export async function logPractice(input: unknown): Promise<LogPracticeResult> {
  const parsed = parsePracticeLog(input, new Date());
  if (!parsed.ok) return parsed;
  const log = parsed.value;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };

  const { data: profile } = await supabase.from("profiles").select("program").eq("id", user.id).single();
  if (!profile?.program) {
    return { ok: false, error: "You're not in a training program yet. Ask a teacher to add you." };
  }

  // A double-tap sends the same requestId twice: the second one is already saved.
  const { data: existing } = await supabase
    .from("practice_logs")
    .select("id")
    .eq("request_id", log.requestId)
    .maybeSingle();
  if (existing) return { ok: true };

  const { error } = await supabase.from("practice_logs").insert({
    user_id: user.id,
    program: profile.program,
    kind: log.kind,
    minutes: log.minutes,
    logged_on: log.loggedOn,
    note: log.note ?? null,
    contact: false,
    status: "pending",
    request_id: log.requestId,
  });
  // 23505: the same requestId landed a moment earlier from a simultaneous tap.
  if (error && error.code !== "23505") {
    console.error("logPractice insert failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }

  revalidatePath("/app");
  revalidatePath("/app/hours");
  return { ok: true };
}
