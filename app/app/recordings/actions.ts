"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";

export type WatchResult = { ok: true; status: "logged" | "already" | "not_counted" } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A recording was watched all the way through: log its hours for a teacher to confirm (once). */
export async function logRecordingWatched(recordingId: string): Promise<WatchResult> {
  if (!UUID.test(String(recordingId))) return { ok: false, error: "We couldn't find that recording." };
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("log_recording_watched", { p_recording: recordingId });
  if (error) {
    console.error("logRecordingWatched failed", error.code, error.message);
    return { ok: false, error: "We couldn't log those hours. Please let your teacher know." };
  }
  revalidatePath("/app/recordings");
  revalidatePath("/app/hours");
  return { ok: true, status: data === "logged" || data === "already" ? data : "not_counted" };
}
