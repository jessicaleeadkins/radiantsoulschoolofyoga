import { computeHours, creditLogs } from "@/lib/hours";
import type { ProgramCode } from "@/lib/programs";
import type { createServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** Loads one student's attendance and approved logs and totals them for their program. */
export async function loadHours(supabase: Client, userId: string, program: ProgramCode) {
  const [categories, blockCategories, attendance, logs, credits] = await Promise.all([
    supabase.from("ya_categories").select("id, program, name, min_minutes, sort").eq("program", program),
    supabase.from("block_categories").select("block_id, program, category_id").eq("program", program),
    supabase.from("attendance").select("block_id").eq("user_id", userId),
    supabase
      .from("practice_logs")
      .select("program, minutes, category_id, status")
      .eq("user_id", userId)
      .eq("program", program)
      .eq("status", "approved"),
    supabase.rpc("assignment_credits", { p_user: userId }),
  ]);

  const attendedBlockIds = (attendance.data ?? []).map((a) => a.block_id);
  const blocks = attendedBlockIds.length
    ? ((await supabase.from("session_blocks").select("id, minutes").in("id", attendedBlockIds)).data ?? [])
    : [];

  return computeHours({
    program,
    categories: categories.data ?? [],
    blocks,
    blockCategories: blockCategories.data ?? [],
    attendedBlockIds,
    // Passed readings and essays credit their minutes, like approved practice logs.
    logs: [...(logs.data ?? []), ...creditLogs(credits.data ?? [])],
  });
}
