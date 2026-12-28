"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { INVALID_EMAIL, isValidEmail } from "@/lib/email";
import { siteUrl } from "@/lib/site";
import { normalizePhone } from "@/lib/phone";

type Result = { ok: true } | { ok: false; error: string };
const SIGN_IN_AGAIN: Result = { ok: false, error: "Please sign in again." };
const EMAIL_MODES = ["instant", "daily", "off"] as const;
type EmailMode = (typeof EMAIL_MODES)[number];

async function me() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

/** Which tabs show a number for new things, and how notification emails arrive. */
export async function saveNotificationSettings(input: {
  training: boolean;
  library: boolean;
  community: boolean;
  emailMode: string;
}): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return SIGN_IN_AGAIN;
  if (!EMAIL_MODES.includes(input.emailMode as EmailMode)) return { ok: false, error: "Please choose how you'd like emails." };
  const { error } = await supabase.from("notification_settings").upsert(
    {
      user_id: user.id,
      training: Boolean(input.training),
      library: Boolean(input.library),
      community: Boolean(input.community),
      email_mode: input.emailMode as EmailMode,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) return failed("saveNotificationSettings", error);
  revalidatePath("/app", "layout");
  return { ok: true };
}

/** Starts an email change: Supabase emails a confirmation link, and the address changes once it's used. */
export async function changeEmail(raw: string): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return SIGN_IN_AGAIN;
  const email = String(raw ?? "").trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: INVALID_EMAIL };
  if (email === user.email?.toLowerCase()) return { ok: false, error: "That's already your email." };
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: `${siteUrl()}/auth/callback` });
  if (error) {
    if (error.code === "email_exists" || /already/i.test(error.message)) return { ok: false, error: "Another account already uses that email." };
    return failed("changeEmail", error);
  }
  return { ok: true };
}

/** Sets or changes the password, so the person can sign in without an emailed link. */
export async function setPassword(password: string, confirm: string): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return SIGN_IN_AGAIN;
  const p = String(password ?? "");
  if (p.length < 8) return { ok: false, error: "Please use at least 8 characters." };
  if (p.length > 72) return { ok: false, error: "Please keep it under 72 characters." };
  if (p !== String(confirm ?? "")) return { ok: false, error: "The two passwords don't match." };
  const { error } = await supabase.auth.updateUser({ password: p });
  if (error) {
    if (error.code === "same_password") return { ok: false, error: "That's your current password. Please choose a new one." };
    if (error.code === "weak_password") return { ok: false, error: "That password is too easy to guess. Please try a longer one." };
    if (error.code === "reauthentication_needed") return { ok: false, error: "For safety, please sign in again with an emailed link, then set your password." };
    return failed("setPassword", error);
  }
  return { ok: true };
}

const MENU_KEYS = {
  app: ["training", "hours", "reading", "coach", "classes", "library", "community"],
  teach: ["review", "curriculum", "classes", "people"],
} as const;

/** Saves the places in someone's menu, in order, after Home (or Today). Null goes back to the usual menu. */
export async function saveMenu(kind: "app" | "teach", picks: string[] | null): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return SIGN_IN_AGAIN;
  if (kind !== "app" && kind !== "teach") return { ok: false, error: "Please choose a menu." };
  let value: string[] | null = null;
  if (picks !== null) {
    if (!Array.isArray(picks)) return { ok: false, error: "Please choose your places again." };
    const allowed: readonly string[] = MENU_KEYS[kind];
    value = [...new Set(picks.map(String))].filter((k) => allowed.includes(k));
    if (value.length > 4) return { ok: false, error: "Your menu holds up to four places after Home." };
  }
  const { error } = await supabase
    .from("profiles")
    .update(kind === "app" ? { menu_tabs: value } : { teach_menu_tabs: value })
    .eq("id", user.id);
  if (error) return failed("saveMenu", error);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveName(raw: string): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return SIGN_IN_AGAIN;
  const name = String(raw ?? "").trim().slice(0, 120);
  if (!name) return { ok: false, error: "Please add your name." };
  const { error } = await supabase.from("profiles").update({ full_name: name }).eq("id", user.id);
  if (error) return failed("saveName", error);
  revalidatePath("/app", "layout");
  return { ok: true };
}

/** The phone the school can reach them on; blank removes it. */
export async function savePhone(raw: string): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return SIGN_IN_AGAIN;
  const phone = normalizePhone(raw);
  if (!phone.ok) return { ok: false, error: phone.error };
  const { error } = await supabase.from("profiles").update({ phone: phone.value }).eq("id", user.id);
  if (error) return failed("savePhone", error);
  revalidatePath("/app/settings");
  return { ok: true };
}

function failed(where: string, error: { code?: string; message: string }): Result {
  console.error(`settings: ${where} failed`, error.code, error.message);
  return { ok: false, error: "We couldn't save that. Please try again." };
}

/** Weekly goals for the streak cards: classes a week (1–14) and study days a week (1–7). Blank clears one. */
export async function saveGoals(input: { practice: string | number | null; study: string | number | null }): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return SIGN_IN_AGAIN;
  const read = (v: unknown, max: number) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= max ? n : undefined;
  };
  const practice = read(input?.practice, 14);
  const study = read(input?.study, 7);
  if (practice === undefined || study === undefined) return { ok: false, error: "Please pick a goal from the list." };
  const { error } = await supabase.from("profiles").update({ practice_goal: practice, study_goal: study }).eq("id", user.id);
  if (error) return failed("saveGoals", error);
  revalidatePath("/app", "layout");
  return { ok: true };
}
