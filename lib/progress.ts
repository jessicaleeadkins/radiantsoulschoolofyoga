import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { computeHours } from "@/lib/hours";

/** Loads everything computeHours needs for one student and one program (RLS limits rows to the student). */
export async function loadHours(
  supabase: SupabaseClient<Database>,
  userId: string,
  program: Database["public"]["Enums"]["program_code"],
) {
  const [categories, blockCategories, attendance, logs] = await Promise.all([
    supabase.from("ya_categories").select("id, program, name, min_minutes, sort").eq("program", program),
    supabase.from("block_categories").select("block_id, program, category_id").eq("program", program),
    supabase.from("attendance").select("block_id").eq("user_id", userId),
    supabase
      .from("practice_logs")
      .select("program, minutes, category_id, status")
      .eq("user_id", userId)
      .eq("program", program)
      .eq("status", "approved"),
  ]);
  const attendedBlockIds = (attendance.data ?? []).map((a) => a.block_id);
  const blocks = attendedBlockIds.length
    ? ((await supabase.from("session_blocks").select("id, minutes").in("id", attendedBlockIds)).data ?? [])
    : [];

  const result = computeHours({
    program,
    categories: categories.data ?? [],
    blocks,
    blockCategories: blockCategories.data ?? [],
    attendedBlockIds,
    logs: logs.data ?? [],
  });
  const requiredMinutes = program === "200HR" ? 200 * 60 : 300 * 60;
  return { ...result, requiredMinutes };
}
