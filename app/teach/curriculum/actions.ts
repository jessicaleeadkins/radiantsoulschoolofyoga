"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import { ONLY_TEACHERS, isStaffRoleName, whoAmI } from "@/lib/staff";
import { shiftSchedule } from "@/lib/cohorts";

type Result = { ok: true } | { ok: false; error: string };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PROGRAMS = ["200HR", "300HR"] as const;

async function staffClient() {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  return { supabase, staff: isStaffRoleName(me?.role) };
}

function done(): Result {
  revalidatePath("/teach/content");
  revalidatePath("/teach/cohorts");
  revalidatePath("/app/training", "layout");
  return { ok: true };
}

function failed(where: string, error: { code?: string; message: string }): Result {
  console.error(`curriculum: ${where} failed`, error.code, error.message);
  return { ok: false, error: "We couldn't save that. Please try again." };
}

/** When a module opens for one cohort. An empty date keeps it closed for that cohort. */
export async function setCohortModuleDate(cohortId: string, moduleId: string, opensOn: string): Promise<Result> {
  const { supabase, staff } = await staffClient();
  if (!staff) return { ok: false, error: ONLY_TEACHERS };
  if (opensOn && !DATE.test(opensOn)) return { ok: false, error: "Please pick a date." };
  const { error } = opensOn
    ? await supabase
        .from("cohort_module_dates")
        .upsert({ cohort_id: cohortId, module_id: moduleId, opens_on: opensOn }, { onConflict: "cohort_id,module_id" })
    : await supabase.from("cohort_module_dates").delete().eq("cohort_id", cohortId).eq("module_id", moduleId);
  if (error) return failed("setCohortModuleDate", error);
  return done();
}

const optionalDate = z
  .string()
  .optional()
  .refine((s) => !s || DATE.test(s), "Please pick a date.")
  .transform((s) => s || null);

const cohortSchema = z.object({
  program: z.enum(PROGRAMS, { errorMap: () => ({ message: "Pick a program." }) }),
  name: z.string().trim().min(1, "Please name the cohort.").max(120, "Please keep the name under 120 characters."),
  startsOn: optionalDate,
  copyFrom: z
    .string()
    .optional()
    .transform((s) => s || null),
});

/** A new cohort. With copyFrom, it takes that cohort's module dates moved to its own start date. */
export async function createCohort(input: unknown): Promise<Result> {
  const { supabase, staff } = await staffClient();
  if (!staff) return { ok: false, error: ONLY_TEACHERS };
  const parsed = cohortSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;

  let dates: { module_id: string; opens_on: string }[] = [];
  if (v.copyFrom) {
    if (!v.startsOn) return { ok: false, error: "Pick a start date so the copied dates line up." };
    const { data: source } = await supabase.from("cohorts").select("id, program, starts_on").eq("id", v.copyFrom).maybeSingle();
    if (!source || source.program !== v.program) return { ok: false, error: "Copy dates from a cohort in the same program." };
    const { data: sourceDates } = await supabase.from("cohort_module_dates").select("module_id, opens_on").eq("cohort_id", source.id);
    dates = shiftSchedule(sourceDates ?? [], source.starts_on, v.startsOn);
  }

  const id = crypto.randomUUID();
  const { error } = await supabase.from("cohorts").insert({ id, program: v.program, name: v.name, starts_on: v.startsOn });
  if (error) return failed("createCohort", error);
  if (dates.length > 0) {
    const { error: dateError } = await supabase.from("cohort_module_dates").insert(dates.map((d) => ({ cohort_id: id, ...d })));
    if (dateError) return failed("createCohort dates", dateError);
  }
  return done();
}

const cohortUpdateSchema = z.object({
  name: z.string().trim().min(1, "Please name the cohort.").max(120, "Please keep the name under 120 characters."),
  startsOn: optionalDate,
  endsOn: optionalDate,
});

export async function updateCohort(cohortId: string, input: unknown): Promise<Result> {
  const { supabase, staff } = await staffClient();
  if (!staff) return { ok: false, error: ONLY_TEACHERS };
  const parsed = cohortUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (v.startsOn && v.endsOn && v.endsOn < v.startsOn) return { ok: false, error: "The end date is before the start date." };
  const { error } = await supabase.from("cohorts").update({ name: v.name, starts_on: v.startsOn, ends_on: v.endsOn }).eq("id", cohortId);
  if (error) return failed("updateCohort", error);
  return done();
}

/** Only an empty cohort can go: students keep their place otherwise. */
export async function deleteCohort(cohortId: string): Promise<Result> {
  const { supabase, staff } = await staffClient();
  if (!staff) return { ok: false, error: ONLY_TEACHERS };
  const { data: members } = await supabase.from("profiles").select("id").eq("cohort_id", cohortId).limit(1);
  if ((members ?? []).length > 0) return { ok: false, error: "Move its students to another cohort first." };
  const { error } = await supabase.from("cohorts").delete().eq("id", cohortId);
  if (error) return failed("deleteCohort", error);
  return done();
}

/** A new module at the end of a program. Every cohort of the program shares it. */
export async function addModule(program: string, rawTitle: string): Promise<Result> {
  const { supabase, staff } = await staffClient();
  if (!staff) return { ok: false, error: ONLY_TEACHERS };
  if (!PROGRAMS.includes(program as (typeof PROGRAMS)[number])) return { ok: false, error: "Pick a program." };
  const title = String(rawTitle ?? "").trim();
  if (!title) return { ok: false, error: "Please give the module a title." };
  if (title.length > 120) return { ok: false, error: "Please keep the title under 120 characters." };
  const { data: existing } = await supabase.from("modules").select("number").eq("program", program as (typeof PROGRAMS)[number]);
  const number = Math.max(0, ...(existing ?? []).map((m) => Number(m.number) || 0)) + 1;
  const { error } = await supabase.from("modules").insert({ program: program as (typeof PROGRAMS)[number], number, title });
  if (error) return failed("addModule", error);
  return done();
}

/** Only an empty module can be removed. */
export async function deleteModule(moduleId: string): Promise<Result> {
  const { supabase, staff } = await staffClient();
  if (!staff) return { ok: false, error: ONLY_TEACHERS };
  const [lessons, assignments] = await Promise.all([
    supabase.from("lessons").select("id").eq("module_id", moduleId).limit(1),
    supabase.from("assignments").select("id").eq("module_id", moduleId).limit(1),
  ]);
  if ((lessons.data ?? []).length + (assignments.data ?? []).length > 0) {
    return { ok: false, error: "Move or delete its lessons and assignments first." };
  }
  const { error } = await supabase.from("modules").delete().eq("id", moduleId);
  if (error) return failed("deleteModule", error);
  return done();
}

/**
 * One student's own date for a module: follow their cohort, open on a date, or keep it closed for them.
 */
export async function setStudentModuleDate(
  userId: string,
  moduleId: string,
  mode: "cohort" | "date" | "closed",
  opensOn: string,
): Promise<Result> {
  const { supabase, staff } = await staffClient();
  if (!staff) return { ok: false, error: ONLY_TEACHERS };
  if (mode === "date" && !DATE.test(opensOn ?? "")) return { ok: false, error: "Please pick a date." };
  const { error } =
    mode === "cohort"
      ? await supabase.from("student_module_dates").delete().eq("user_id", userId).eq("module_id", moduleId)
      : await supabase
          .from("student_module_dates")
          .upsert({ user_id: userId, module_id: moduleId, opens_on: mode === "date" ? opensOn : null }, { onConflict: "user_id,module_id" });
  if (error) return failed("setStudentModuleDate", error);
  revalidatePath(`/teach/students/${userId}`);
  return done();
}

/** The elective track a student follows in a module. Empty: they see every track. */
export async function setTrackChoice(userId: string, moduleId: string, track: string): Promise<Result> {
  const { supabase, staff } = await staffClient();
  if (!staff) return { ok: false, error: ONLY_TEACHERS };
  const t = String(track ?? "").trim().slice(0, 60);
  const { error } = t
    ? await supabase.from("track_choices").upsert({ user_id: userId, module_id: moduleId, track: t }, { onConflict: "user_id,module_id" })
    : await supabase.from("track_choices").delete().eq("user_id", userId).eq("module_id", moduleId);
  if (error) return failed("setTrackChoice", error);
  revalidatePath(`/teach/students/${userId}`);
  return done();
}

/** Move a student to another cohort of their program. */
export async function setStudentCohort(userId: string, cohortId: string): Promise<Result> {
  const { supabase, staff } = await staffClient();
  if (!staff) return { ok: false, error: ONLY_TEACHERS };
  const [{ data: person }, { data: cohort }] = await Promise.all([
    supabase.from("profiles").select("program").eq("id", userId).maybeSingle(),
    supabase.from("cohorts").select("program").eq("id", cohortId).maybeSingle(),
  ]);
  if (!person || !cohort || cohort.program !== person.program) return { ok: false, error: "That cohort is for a different program." };
  const { error } = await supabase.from("profiles").update({ cohort_id: cohortId }).eq("id", userId);
  if (error) return failed("setStudentCohort", error);
  revalidatePath(`/teach/students/${userId}`);
  return done();
}
