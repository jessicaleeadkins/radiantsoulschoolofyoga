// Teacher review of self-logged practice. RLS also enforces staff-only updates; this gives clear messages.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export type Decision = "approved" | "rejected";
export type ReviewArgs = { logId: string; decision: Decision; categoryId: string | null; contact: boolean };
export type ReviewResult = { ok: boolean; error?: string };

export async function reviewPracticeLog(
  client: SupabaseClient<Database>,
  reviewer: { id: string; role: Database["public"]["Enums"]["user_role"] },
  args: ReviewArgs,
): Promise<ReviewResult> {
  if (reviewer.role !== "teacher" && reviewer.role !== "admin") return { ok: false, error: "Only teachers can do that." };
  if (args.decision !== "approved" && args.decision !== "rejected") return { ok: false, error: "Choose Confirm or Not counted." };
  if (args.decision === "approved" && !args.categoryId) return { ok: false, error: "Pick a category first." };

  const { data: log } = await client.from("practice_logs").select("id, program").eq("id", args.logId).maybeSingle();
  if (!log) return { ok: false, error: "That log no longer exists." };

  if (args.decision === "approved") {
    const { data: category } = await client
      .from("ya_categories")
      .select("id, program")
      .eq("id", args.categoryId!)
      .maybeSingle();
    if (!category || category.program !== log.program) {
      return { ok: false, error: "That category belongs to a different program." };
    }
  }

  const values =
    args.decision === "approved"
      ? { status: "approved" as const, category_id: args.categoryId, contact: Boolean(args.contact), reviewed_by: reviewer.id }
      : { status: "rejected" as const, category_id: null, contact: false, reviewed_by: reviewer.id };

  const { error } = await client.from("practice_logs").update(values).eq("id", args.logId);
  if (error) return { ok: false, error: "We couldn't save that. Please try again." };
  return { ok: true };
}
