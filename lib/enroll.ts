// Staff enroll a student in one program at a time. Their logs then always belong to that program
// (the database sets each log's program from the profile). Earlier hours and logs stay on record.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { applyLevelEvent, type Level } from "@/lib/levels";

type Program = Database["public"]["Enums"]["program_code"];
export type EnrollArgs = { userId: string; program: Program; cohortId: string };
export type EnrollResult = { ok: boolean; error?: string };

const PROGRAMS: Program[] = ["200HR", "300HR"];

export async function enrollStudent(
  client: SupabaseClient<Database>,
  staff: { id: string; role: Database["public"]["Enums"]["user_role"] },
  args: EnrollArgs,
): Promise<EnrollResult> {
  if (staff.role !== "teacher" && staff.role !== "admin") return { ok: false, error: "Only teachers can do that." };
  if (!PROGRAMS.includes(args.program)) return { ok: false, error: "Pick the 200HR or 300HR." };
  if (!args.cohortId) return { ok: false, error: "Pick a cohort first." };

  const { data: cohort } = await client.from("cohorts").select("id, program").eq("id", args.cohortId).maybeSingle();
  if (!cohort || cohort.program !== args.program) return { ok: false, error: "That cohort is for a different program." };

  const { data: person } = await client
    .from("profiles")
    .select("id, level, modules_paused")
    .eq("id", args.userId)
    .maybeSingle();
  if (!person) return { ok: false, error: "We couldn't find that person." };

  const next = applyLevelEvent({ level: person.level as Level, modulesPaused: person.modules_paused }, "enrolled");
  const { error } = await client
    .from("profiles")
    .update({ program: args.program, cohort_id: args.cohortId, level: next.level })
    .eq("id", args.userId);
  if (error) return { ok: false, error: "We couldn't save that. Please try again." };
  return { ok: true };
}
