"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { enrollStudent, type EnrollResult } from "@/lib/enroll";

export async function assignProgram(userId: string, program: "200HR" | "300HR", cohortId: string): Promise<EnrollResult> {
  const profile = await requireProfile();
  const supabase = await createServerClient();
  const result = await enrollStudent(supabase, profile, { userId, program, cohortId });
  if (result.ok) revalidatePath("/teach/people");
  return result;
}
