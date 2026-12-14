"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { reviewPracticeLog, type Decision, type ReviewResult } from "@/lib/review";

export async function reviewLog(
  logId: string,
  decision: Decision,
  categoryId: string | null,
  contact: boolean,
): Promise<ReviewResult> {
  // requireProfile (not requireStaff) so a student gets a clear message instead of a redirect.
  const profile = await requireProfile();
  const supabase = await createServerClient();
  const result = await reviewPracticeLog(supabase, profile, { logId, decision, categoryId, contact });
  if (result.ok) {
    revalidatePath("/teach");
    revalidatePath("/teach/hours");
  }
  return result;
}
