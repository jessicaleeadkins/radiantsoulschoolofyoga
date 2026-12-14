"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { parseUserUpdate } from "@/lib/admin";
import { ONLY_ADMINS, whoAmI } from "@/lib/staff";

export type Result = { ok: true } | { ok: false; error: string };

export async function updateUser(userId: string, input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (me?.role !== "admin") return { ok: false, error: ONLY_ADMINS };

  const parsed = parseUserUpdate(input);
  if (!parsed.ok) return parsed;
  const v = parsed.value;

  if (userId === me.id && v.role !== "admin") return { ok: false, error: "You can't remove your own admin access." };

  if (v.cohortId) {
    const { data: cohort } = await supabase.from("cohorts").select("program").eq("id", v.cohortId).maybeSingle();
    if (!cohort || cohort.program !== v.program) return { ok: false, error: "That cohort is for a different program." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: v.fullName, role: v.role, level: v.level, program: v.program, cohort_id: v.cohortId })
    .eq("id", userId);
  if (error) {
    console.error("updateUser failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }

  revalidatePath("/teach/users");
  return { ok: true };
}
