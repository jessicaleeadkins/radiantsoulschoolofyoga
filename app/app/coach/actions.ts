"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { chat, gatewayToken } from "@/lib/ai";
import {
  buildMessages,
  CLASS_LEVELS,
  coachAccess,
  depthFor,
  MODES,
  modeLabel,
  parseCoachReply,
  practiceMinutes,
  speakingStats,
  startOfEasternDay,
  STYLES,
  type CoachResult,
  type Depth,
  type Mode,
} from "@/lib/coach";
import { easternToday } from "@/lib/pricing";
import type { Json } from "@/lib/database.types";

export type CoachInput = {
  mode: string;
  style: string;
  classLevel: string;
  pose?: string;
  text: string;
  /** When they started this practice (ms), to count real time toward hours. */
  startedAt?: number;
  /** Teachers can choose 200 or 300; trainees practice at their program's level. */
  depth?: string;
  /** The class theme or intention. */
  theme?: string;
  /** Seconds spent speaking, for pacing. */
  seconds?: number;
  /** A challenge from their teacher that this practice answers. */
  challengeId?: string;
};

export type CoachOutcome =
  | { ok: true; id: string; result: CoachResult; remaining: number; loggedMinutes: number | null }
  | { ok: false; error: string; remaining?: number };

const MAX_TEXT: Record<Mode, number> = { cue: 4000, ask: 2000, sequence: 8000, creative: 2000, class: 20000, dharma: 6000 };

type Client = Awaited<ReturnType<typeof createServerClient>>;

/**
 * What this person's plan allows and how much is used: today's practices for a daily allowance, every practice
 * for the members' trial. Only practices that got an answer count.
 */
async function allowance(supabase: Client, me: { id: string; role: string; level: string }) {
  const { data: membership } = await supabase.from("memberships").select("plan, status").eq("user_id", me.id).maybeSingle();
  const teacherPlan = membership?.plan === "teacher" && ["active", "trialing", "past_due"].includes(membership.status ?? "");
  const access = coachAccess(me, teacherPlan);
  if (access.kind === "none") return { access, used: 0, remaining: 0 };
  let query = supabase.from("coach_sessions").select("id, status").eq("user_id", me.id);
  if (access.kind === "daily") query = query.gte("created_at", startOfEasternDay().toISOString());
  const { data: sessions } = await query;
  const used = (sessions ?? []).filter((s) => s.status !== "failed").length;
  return { access, used, remaining: Math.max(0, access.limit - used) };
}

/** How many practices are left: today's, or what's left of the members' trial. */
export async function practicesLeft(): Promise<number> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return 0;
  const { data: me } = await supabase.from("profiles").select("id, role, level").eq("id", user.id).maybeSingle();
  if (!me) return 0;
  return (await allowance(supabase, me)).remaining;
}

/** Run one practice with the coach: check access and the daily limit, ask the AI, save the scorecard, log hours. */
export async function runCoach(input: CoachInput): Promise<CoachOutcome> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const { data: me } = await supabase.from("profiles").select("id, role, level, program").eq("id", user.id).maybeSingle();
  if (!me) return { ok: false, error: "Please sign in again." };

  const { data: sections } = await supabase.rpc("my_sections");
  const staff = me.role === "teacher" || me.role === "admin";
  if (!staff && !((sections as string[] | null) ?? []).includes("coach")) {
    return { ok: false, error: "The Cue Coach comes with teacher training and the Teacher membership." };
  }
  const plan = await allowance(supabase, me);
  if (plan.access.kind === "none") return { ok: false, error: "The Cue Coach comes with teacher training and the Teacher membership." };
  if (plan.remaining <= 0) {
    return plan.access.kind === "trial"
      ? { ok: false, error: `You've used your ${plan.access.limit} free practices. The Teacher membership or teacher training gives you more.`, remaining: 0 }
      : { ok: false, error: `You've used all ${plan.access.limit} practices for today. They refresh at midnight.`, remaining: 0 };
  }
  const { limit } = plan.access;
  const { used } = plan;

  // A challenge sets what's practiced.
  let challenge: { id: string; title: string; prompt: string; mode: string; style: string; class_level: string; pose: string | null; theme: string | null } | null =
    null;
  if (input.challengeId) {
    const { data } = await supabase
      .from("coach_challenges")
      .select("id, title, prompt, mode, style, class_level, pose, theme")
      .eq("id", input.challengeId)
      .maybeSingle();
    if (!data) return { ok: false, error: "We couldn't find that challenge." };
    challenge = data;
  }

  const mode = MODES.find((m) => m.value === (challenge?.mode ?? input.mode))?.value;
  if (!mode) return { ok: false, error: "Please choose what you'd like to practice." };
  const style = (STYLES as readonly string[]).includes(challenge?.style ?? input.style) ? (challenge?.style ?? input.style) : null;
  if (!style) return { ok: false, error: "Please choose a style of yoga." };
  const classLevel = CLASS_LEVELS.find((l) => l.value === (challenge?.class_level ?? input.classLevel))?.value ?? "all";
  const theme = String(input.theme ?? challenge?.theme ?? "").trim().slice(0, 200) || null;
  const seconds =
    typeof input.seconds === "number" && Number.isFinite(input.seconds) && input.seconds >= 1 ? Math.min(Math.round(input.seconds), 7200) : null;
  const text = String(input.text ?? "").trim();
  if (!text) return { ok: false, error: mode === "sequence" ? "Add your sequence first." : "Say or type something first." };
  if (text.length > MAX_TEXT[mode]) return { ok: false, error: "That's a little long for one practice. Please trim it." };
  // A challenge's pose is the one practiced.
  const pose = String(challenge?.pose || input.pose || "").trim().slice(0, 120) || null;
  const depth: Depth = staff && (input.depth === "200" || input.depth === "300") ? input.depth : depthFor(me.program);

  const id = crypto.randomUUID();
  const started = await supabase
    .from("coach_sessions")
    .insert({ id, user_id: me.id, mode, style, class_level: classLevel, depth, pose, input: text, theme, seconds, challenge_id: challenge?.id ?? null });
  if (started.error) {
    console.error("coach session insert failed", started.error.message);
    return { ok: false, error: "We couldn't start that practice. Please try again." };
  }

  const request = {
    mode,
    style,
    classLevel,
    depth,
    pose,
    text,
    theme,
    seconds,
    challenge: challenge ? { title: challenge.title, prompt: challenge.prompt } : null,
  };
  const messages = buildMessages(request);
  const token = gatewayToken((await headers()).get("x-vercel-oidc-token"));
  // Room for the longest scorecards (300-hour coaching adds Sanskrit, meridians and adjustments). Only the words written are billed.
  const maxTokens = mode === "sequence" || mode === "class" || mode === "dharma" ? 7000 : 5000;
  let reply = await chat(messages, { token, maxTokens, user: me.id });
  let result = reply.ok ? parseCoachReply(reply.text, request) : null;
  if (reply.ok && !result) {
    console.error("coach reply unreadable", { mode, depth, cutOff: reply.cutOff, length: reply.text.length });
    // One more try, asking for the JSON alone.
    reply = await chat([...messages, { role: "user", content: "Please reply with the JSON object only." }], { token, maxTokens, user: me.id });
    result = reply.ok ? parseCoachReply(reply.text, request) : null;
  }
  if (!result) {
    await supabase.from("coach_sessions").update({ status: "failed" }).eq("id", id);
    return { ok: false, error: reply.ok ? "The coach's answer didn't come through clearly. Please try again." : reply.error, remaining: limit - used };
  }

  if (result.pacing) {
    const stats = speakingStats(text, seconds);
    result.pacing.wpm = stats.wpm;
    result.pacing.seconds = stats.seconds;
  }
  const minutes = practiceMinutes(mode, typeof input.startedAt === "number" ? input.startedAt : null);
  const saved = await supabase
    .from("coach_sessions")
    .update({ status: "done", result: JSON.parse(JSON.stringify(result)) as Json, score: result.overall ?? null, minutes })
    .eq("id", id);
  if (saved.error) console.error("coach session save failed", saved.error.message);

  // Scored practices count toward Professional Essentials hours, pending a teacher's approval.
  let loggedMinutes: number | null = null;
  if (minutes && me.role === "student" && me.level === "trainee" && me.program) {
    const { data: category } = await supabase
      .from("ya_categories")
      .select("id")
      .eq("program", me.program)
      .eq("name", "Professional Essentials")
      .maybeSingle();
    const logId = crypto.randomUUID();
    const logged = await supabase.from("practice_logs").insert({
      id: logId,
      user_id: me.id,
      program: me.program,
      kind: "teaching",
      minutes,
      logged_on: easternToday(),
      note: `Cue Coach · ${modeLabel(mode)}${pose ? ` · ${pose}` : ""} · ${style} · score ${result.overall ?? "–"}`,
      category_id: category?.id ?? null,
      request_id: id,
    });
    if (logged.error) console.error("coach hours log failed", logged.error.message);
    else {
      loggedMinutes = minutes;
      await supabase.from("coach_sessions").update({ practice_log_id: logId }).eq("id", id);
    }
  }

  revalidatePath("/app/coach");
  if (challenge) revalidatePath("/app/coach/challenges");
  return { ok: true, id, result, remaining: limit - used - 1, loggedMinutes };
}

/** Teachers leave a note on a practice; the student is notified. */
export async function addCoachNote(sessionId: string, note: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (me?.role !== "teacher" && me?.role !== "admin") return { ok: false, error: "Only teachers can do that." };
  const text = String(note ?? "").trim();
  if (!text) return { ok: false, error: "Write a note first." };
  if (text.length > 4000) return { ok: false, error: "Please keep the note under 4,000 characters." };
  const { error } = await supabase
    .from("coach_sessions")
    .update({ teacher_note: text, teacher_note_by: user.id, teacher_note_at: new Date().toISOString() })
    .eq("id", sessionId);
  if (error) return { ok: false, error: "We couldn't save that note. Please try again." };
  revalidatePath("/teach/coach");
  revalidatePath(`/app/coach/${sessionId}`);
  return { ok: true };
}
