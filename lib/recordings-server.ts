import type { createServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** Which recordings this person has watched through, and where their hours stand: {recording id: status}. */
export async function myRecordingHours(supabase: Client, userId: string): Promise<Record<string, string>> {
  const { data } = await supabase.from("practice_logs").select("recording_id, status").eq("user_id", userId).not("recording_id", "is", null);
  return Object.fromEntries((data ?? []).map((l) => [l.recording_id as string, l.status as string]));
}
