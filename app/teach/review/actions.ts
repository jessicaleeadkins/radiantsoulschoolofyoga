"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { ONLY_TEACHERS, isStaffRoleName, whoAmI } from "@/lib/staff";

export type Result = { ok: true } | { ok: false; error: string };

export async function reviewSubmission(
  submissionId: string,
  decision: "passed" | "needs_revision",
  feedback: string,
): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  if (decision !== "passed" && decision !== "needs_revision") return { ok: false, error: "Please choose Pass or Needs revision." };

  const note = (feedback ?? "").trim();
  if (decision === "needs_revision" && !note) return { ok: false, error: "Add a note so they know what to change." };

  const { error } = await supabase
    .from("submissions")
    .update({ status: decision, feedback: note || null, reviewed_by: me!.id, reviewed_at: new Date().toISOString() })
    .eq("id", submissionId);
  if (error) {
    console.error("reviewSubmission failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  revalidatePath("/teach");
  revalidatePath("/teach/review");
  return { ok: true };
}
