"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { chat, gatewayToken } from "@/lib/ai";
import { assistFeedbackMessages, assistResult, gradePlacement, readAnswer, regionLabel, type AssistKey } from "@/lib/assists";
import type { CoachResult } from "@/lib/coach";
import { easternToday } from "@/lib/pricing";
import type { Json } from "@/lib/database.types";
import { practicesLeft } from "@/app/app/coach/actions";

export type AssistOutcome =
  | { ok: true; id: string; result: CoachResult; remaining: number; loggedMinutes: number | null }
  | { ok: false; error: string };

/** One hands-on assist practice: save their answer, then score it against the approved key and coach the words. */
export async function runAssist(scenarioId: string, input: unknown, startedAt?: number): Promise<AssistOutcome> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const { data: me } = await supabase.from("profiles").select("id, role, level, program").eq("id", user.id).maybeSingle();
  if (!me) return { ok: false, error: "Please sign in again." };
  const { data: allowed } = await supabase.rpc("can_practice_assists");
  if (!allowed) return { ok: false, error: "Hands-on assists are part of the 300-hour training." };

  const remaining = await practicesLeft();
  if (remaining <= 0) return { ok: false, error: "You've used all your Coach practices for today. They refresh at midnight." };

  const answer = readAnswer(input);
  if (!answer) return { ok: false, error: "Please choose whether to assist first." };
  if (answer.touch && Object.keys(answer.hands).length === 0) return { ok: false, error: "Tap where your hands go, or choose not to touch." };
  if (answer.touch && !answer.consent) return { ok: false, error: "Write how you'd ask for consent first." };
  if (!answer.cue) return { ok: false, error: answer.touch ? "Add the cue you'd say with the assist." : "Add the cue or prop you'd offer instead." };

  const { data: list } = await supabase.rpc("assist_practice_list");
  const scenario = (list ?? []).find((s) => s.id === scenarioId);
  if (!scenario) return { ok: false, error: "That scenario isn't available any more." };

  const id = crypto.randomUUID();
  const started = await supabase.from("coach_sessions").insert({
    id,
    user_id: me.id,
    mode: "assist",
    style: "Hands-on assist",
    class_level: "all",
    depth: "300",
    pose: scenario.pose.slice(0, 120),
    input: JSON.stringify(answer),
    assist_scenario_id: scenario.id,
  });
  if (started.error) {
    console.error("assist session insert failed", started.error.message);
    return { ok: false, error: "We couldn't start that practice. Please try again." };
  }

  const { data: keyData } = await supabase.rpc("assist_key", { p_session: id });
  const key = keyData as unknown as AssistKey | null;
  if (!key) {
    await supabase.from("coach_sessions").update({ status: "failed" }).eq("id", id);
    return { ok: false, error: "We couldn't check that practice. Please try again." };
  }
  const placement = gradePlacement(answer, key);
  const token = gatewayToken((await headers()).get("x-vercel-oidc-token"));
  const messages = assistFeedbackMessages(scenario, key, answer, placement);
  let reply = await chat(messages, { token, maxTokens: 2500, user: me.id });
  let result = reply.ok ? assistResult(reply.text, scenario, key, answer, placement) : null;
  if (reply.ok && !result) {
    reply = await chat([...messages, { role: "user", content: "Please reply with the JSON object only." }], { token, maxTokens: 2500, user: me.id });
    result = reply.ok ? assistResult(reply.text, scenario, key, answer, placement) : null;
  }
  if (!result) {
    await supabase.from("coach_sessions").update({ status: "failed" }).eq("id", id);
    return { ok: false, error: reply.ok ? "The coach's answer didn't come through clearly. Please try again." : reply.error };
  }

  // Real time spent, up to 15 minutes.
  const now = Date.now();
  const minutes =
    typeof startedAt === "number" && Number.isFinite(startedAt) && startedAt <= now ? Math.min(Math.max(Math.round((now - startedAt) / 60000), 1), 15) : 1;
  const saved = await supabase
    .from("coach_sessions")
    .update({ status: "done", result: JSON.parse(JSON.stringify(result)) as Json, score: result.overall ?? null, minutes })
    .eq("id", id);
  if (saved.error) console.error("assist session save failed", saved.error.message);

  // Counts toward Techniques, Training & Practice hours, pending a teacher's approval.
  let loggedMinutes: number | null = null;
  if (me.role === "student" && me.level === "trainee" && me.program) {
    const { data: category } = await supabase
      .from("ya_categories")
      .select("id")
      .eq("program", me.program)
      .eq("name", "Techniques, Training & Practice")
      .maybeSingle();
    const logId = crypto.randomUUID();
    const logged = await supabase.from("practice_logs").insert({
      id: logId,
      user_id: me.id,
      program: me.program,
      kind: "teaching",
      minutes,
      logged_on: easternToday(),
      note: `Cue Coach · Hands-on assist · ${scenario.pose} · ${answer.touch ? Object.keys(answer.hands).map(regionLabel).join(", ") : "no touch"} · score ${result.overall ?? "–"}`,
      category_id: category?.id ?? null,
      request_id: id,
    });
    if (logged.error) console.error("assist hours log failed", logged.error.message);
    else {
      loggedMinutes = minutes;
      await supabase.from("coach_sessions").update({ practice_log_id: logId }).eq("id", id);
    }
  }

  revalidatePath("/app/coach");
  return { ok: true, id, result, remaining: remaining - 1, loggedMinutes };
}
