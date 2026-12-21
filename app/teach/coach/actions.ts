"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { ONLY_TEACHERS, isStaffRoleName, whoAmI } from "@/lib/staff";
import { CLASS_LEVELS, STYLES } from "@/lib/coach";

type Result = { ok: true } | { ok: false; error: string };
const CHALLENGE_MODES = ["cue", "sequence", "class", "dharma"];

export type ChallengeInput = {
  title: string;
  prompt: string;
  mode: string;
  style: string;
  classLevel: string;
  pose?: string;
  theme?: string;
  /** A training's code ("200HR"), or a cohort id. */
  audience: string;
  dueOn?: string;
};

/** Set a challenge for a cohort or a whole training; trainees are notified. */
export async function createChallenge(input: ChallengeInput): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!me || !isStaffRoleName(me.role)) return { ok: false, error: ONLY_TEACHERS };
  const title = String(input.title ?? "").trim();
  const prompt = String(input.prompt ?? "").trim();
  if (!title) return { ok: false, error: "Please give the challenge a title." };
  if (!prompt) return { ok: false, error: "Please describe the challenge." };
  if (title.length > 120 || prompt.length > 2000) return { ok: false, error: "That's a little long. Please trim it." };
  if (!CHALLENGE_MODES.includes(input.mode)) return { ok: false, error: "Please choose what they'll practice." };
  if (!(STYLES as readonly string[]).includes(input.style)) return { ok: false, error: "Please choose a style of yoga." };
  const classLevel = CLASS_LEVELS.find((l) => l.value === input.classLevel)?.value ?? "all";
  const dueOn = /^\d{4}-\d{2}-\d{2}$/.test(String(input.dueOn ?? "")) ? input.dueOn! : null;

  let program: string | null = null;
  let cohortId: string | null = null;
  if (/^[A-Z0-9][A-Z0-9-]{1,23}$/.test(String(input.audience))) {
    const { data: training } = await supabase.from("trainings").select("code").eq("code", input.audience).maybeSingle();
    if (!training) return { ok: false, error: "Please choose who the challenge is for." };
    program = training.code;
  } else {
    const { data: cohort } = await supabase.from("cohorts").select("id, program").eq("id", input.audience).maybeSingle();
    if (!cohort) return { ok: false, error: "Please choose who the challenge is for." };
    cohortId = cohort.id;
    program = cohort.program;
  }

  const { error } = await supabase.from("coach_challenges").insert({
    title,
    prompt,
    mode: input.mode,
    style: input.style,
    class_level: classLevel,
    pose: String(input.pose ?? "").trim().slice(0, 120) || null,
    theme: String(input.theme ?? "").trim().slice(0, 200) || null,
    program,
    cohort_id: cohortId,
    due_on: dueOn,
    created_by: me.id,
  });
  if (error) {
    console.error("createChallenge failed", error.message);
    return { ok: false, error: "We couldn't save that challenge. Please try again." };
  }
  revalidatePath("/teach/coach/challenges");
  revalidatePath("/app/coach/challenges");
  return { ok: true };
}

/** Hide a challenge from trainees, or show it again. */
export async function setChallengePublished(id: string, published: boolean): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!me || !isStaffRoleName(me.role)) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase.from("coach_challenges").update({ published }).eq("id", id);
  if (error) return { ok: false, error: "We couldn't update that. Please try again." };
  revalidatePath("/teach/coach/challenges");
  revalidatePath("/app/coach/challenges");
  return { ok: true };
}
