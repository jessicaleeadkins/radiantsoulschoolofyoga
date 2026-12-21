"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { isStaffRoleName, ONLY_TEACHERS, whoAmI } from "@/lib/staff";

type Result = { ok: true } | { ok: false; error: string };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A scheduled break (holiday, between modules): study streaks hold through it. */
export async function addBreak(input: { program: string; startsOn: string; endsOn: string; label: string }): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  const program = /^[A-Z0-9][A-Z0-9-]{1,23}$/.test(String(input.program ?? "")) ? input.program : null;
  if (!DATE.test(input.startsOn) || !DATE.test(input.endsOn)) return { ok: false, error: "Pick the first and last day of the break." };
  if (input.endsOn < input.startsOn) return { ok: false, error: "The last day comes after the first." };
  const label = String(input.label ?? "").trim().slice(0, 120) || null;
  const { error } = await supabase.from("training_breaks").insert({ program, starts_on: input.startsOn, ends_on: input.endsOn, label });
  if (error) {
    console.error("addBreak failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  revalidatePath("/teach/students/study");
  revalidatePath("/app", "layout");
  return { ok: true };
}

export async function removeBreak(id: string): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase.from("training_breaks").delete().eq("id", String(id));
  if (error) {
    console.error("removeBreak failed", error.code, error.message);
    return { ok: false, error: "We couldn't remove that. Please try again." };
  }
  revalidatePath("/teach/students/study");
  revalidatePath("/app", "layout");
  return { ok: true };
}
