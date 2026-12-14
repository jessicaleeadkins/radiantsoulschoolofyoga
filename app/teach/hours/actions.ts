"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";

export type ReviewResult = { ok: boolean; error?: string };

const ONLY_TEACHERS = "Only teachers can do that.";

export async function reviewLog(
  logId: string,
  decision: "approved" | "rejected",
  categoryId: string | null,
  contact: boolean,
): Promise<ReviewResult> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: ONLY_TEACHERS };

  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (me?.role !== "teacher" && me?.role !== "admin") return { ok: false, error: ONLY_TEACHERS };

  if (decision !== "approved" && decision !== "rejected") return { ok: false, error: "Please choose Confirm or Not counted." };
  if (decision === "approved" && !categoryId) return { ok: false, error: "Pick a category first." };

  const values =
    decision === "approved"
      ? { status: "approved" as const, category_id: categoryId, contact: Boolean(contact), reviewed_by: user.id }
      : { status: "rejected" as const, category_id: null, contact: false, reviewed_by: user.id };

  const { error } = await supabase.from("practice_logs").update(values).eq("id", logId);
  if (error) {
    console.error("reviewLog failed", error.code, error.message);
    return {
      ok: false,
      error: error.code === "23514" ? "That category belongs to a different program." : "We couldn't save that. Please try again.",
    };
  }

  revalidatePath("/teach");
  revalidatePath("/teach/hours");
  return { ok: true };
}
