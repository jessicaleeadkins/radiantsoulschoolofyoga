"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { isStaffRoleName, whoAmI, ONLY_TEACHERS } from "@/lib/staff";

type Result = { ok: true } | { ok: false; error: string };

/** Marks someone on the teacher training interest list as contacted, or not yet. */
export async function markContacted(userId: string, contacted: boolean): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!me || !isStaffRoleName(me.role)) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase
    .from("ytt_interest")
    .update({ contacted_at: contacted ? new Date().toISOString() : null })
    .eq("user_id", String(userId));
  if (error) {
    console.error("markContacted failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  revalidatePath("/teach/interest");
  revalidatePath("/teach");
  return { ok: true };
}
