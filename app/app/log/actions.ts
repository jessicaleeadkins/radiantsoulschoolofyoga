"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { savePracticeLog, type SaveResult } from "@/lib/practice";

export async function logPractice(input: unknown): Promise<SaveResult> {
  const profile = await requireProfile();
  const supabase = await createServerClient();
  const result = await savePracticeLog(supabase, profile, input, new Date());
  if (result.ok) revalidatePath("/app/hours");
  return result;
}
