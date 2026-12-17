"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { chat, gatewayToken } from "@/lib/ai";
import { ONLY_TEACHERS, isStaffRoleName, whoAmI } from "@/lib/staff";
import { POSES } from "@/lib/coach";
import { draftMessages, isDirection, isRegion, parseDrafts, type Direction, type Region } from "@/lib/assists";

type Result = { ok: true; count?: number } | { ok: false; error: string };
type Client = Awaited<ReturnType<typeof createServerClient>>;

async function staff(supabase: Client) {
  const me = await whoAmI(supabase);
  return me && isStaffRoleName(me.role) ? me : null;
}

function refresh() {
  revalidatePath("/teach/coach/assists");
  revalidatePath("/app/coach/assists", "layout");
}

/** The AI drafts scenarios for a pose. They wait as drafts until a teacher approves each one. */
export async function draftAssists(pose: string, count: number, includeNoTouch: boolean, note: string): Promise<Result> {
  const supabase = await createServerClient();
  const me = await staff(supabase);
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const p = String(pose ?? "").trim();
  if (!(POSES as readonly string[]).includes(p)) return { ok: false, error: "Choose a pose from the list." };
  const n = Math.min(Math.max(Math.round(Number(count) || 3), 1), 5);
  const token = gatewayToken((await headers()).get("x-vercel-oidc-token"));
  const reply = await chat(draftMessages(p, n, Boolean(includeNoTouch), String(note ?? "").trim().slice(0, 500)), {
    token,
    maxTokens: 4000,
    user: me.id,
  });
  if (!reply.ok) return { ok: false, error: reply.error };
  const drafts = parseDrafts(reply.text);
  if (drafts.length === 0) return { ok: false, error: "The coach's drafts didn't come through clearly. Please try again." };
  const { error } = await supabase.from("assist_scenarios").insert(
    drafts.map((d) => ({
      pose: p,
      title: d.title,
      situation: d.situation,
      should_touch: d.should_touch,
      regions: d.regions,
      directions: d.directions,
      key_cue: d.key_cue,
      alternative: d.alternative,
      why: d.why,
      contraindications: d.contraindications,
      drafted_by_ai: true,
      created_by: me.id,
    })),
  );
  if (error) {
    console.error("draftAssists insert failed", error.code, error.message);
    return { ok: false, error: "We couldn't save the drafts. Please try again." };
  }
  refresh();
  return { ok: true, count: drafts.length };
}

/** Reads the scenario form. */
function readScenario(input: unknown): { ok: true; row: Record<string, unknown> } | { ok: false; error: string } {
  const i = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const text = (k: string, max: number) => String(i[k] ?? "").trim().slice(0, max);
  const pose = text("pose", 120);
  if (!(POSES as readonly string[]).includes(pose)) return { ok: false, error: "Choose a pose from the list." };
  const title = text("title", 160);
  const situation = text("situation", 1500);
  if (!title) return { ok: false, error: "Add a short title." };
  if (!situation) return { ok: false, error: "Describe the student and what you notice." };
  const should_touch = i.should_touch !== false;
  const hands = (i.hands && typeof i.hands === "object" ? i.hands : {}) as Record<string, unknown>;
  const regions: Region[] = [];
  const directions: Partial<Record<Region, Direction>> = {};
  if (should_touch) {
    for (const [r, d] of Object.entries(hands)) {
      if (!isRegion(r)) continue;
      regions.push(r);
      if (isDirection(d)) directions[r] = d;
    }
    if (regions.length === 0) return { ok: false, error: "Choose where the hands go, or mark it as no touch." };
  }
  const alternative = text("alternative", 1000) || null;
  if (!should_touch && !alternative) return { ok: false, error: "Add the verbal cue or prop to offer instead." };
  return {
    ok: true,
    row: {
      pose,
      title,
      situation,
      should_touch,
      regions,
      directions,
      key_cue: text("key_cue", 1000) || null,
      alternative,
      why: text("why", 2000) || null,
      contraindications: text("contraindications", 1000) || null,
    },
  };
}

/** Add a scenario by hand (id null) or edit one. Editing an approved scenario keeps it approved. */
export async function saveScenario(id: string | null, input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await staff(supabase);
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const form = readScenario(input);
  if (!form.ok) return form;
  const { error } = id
    ? await supabase
        .from("assist_scenarios")
        .update({ ...form.row, updated_at: new Date().toISOString() })
        .eq("id", String(id))
    : await supabase.from("assist_scenarios").insert({ ...(form.row as { pose: string; title: string; situation: string }), created_by: me.id });
  if (error) {
    console.error("saveScenario failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  refresh();
  return { ok: true };
}

/** Approve a scenario so trainees can practice it, or take it back to draft. */
export async function setScenarioApproved(id: string, approved: boolean): Promise<Result> {
  const supabase = await createServerClient();
  const me = await staff(supabase);
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase
    .from("assist_scenarios")
    .update(
      approved
        ? { status: "approved", approved_by: me.id, approved_at: new Date().toISOString() }
        : { status: "draft", approved_by: null, approved_at: null },
    )
    .eq("id", String(id));
  if (error) {
    console.error("setScenarioApproved failed", error.code, error.message);
    return { ok: false, error: "We couldn't change that. Please try again." };
  }
  refresh();
  return { ok: true };
}

/** Delete a scenario. Past practices keep their scorecards. */
export async function deleteScenario(id: string): Promise<Result> {
  const supabase = await createServerClient();
  if (!(await staff(supabase))) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase.from("assist_scenarios").delete().eq("id", String(id));
  if (error) {
    console.error("deleteScenario failed", error.code, error.message);
    return { ok: false, error: "We couldn't delete that. Please try again." };
  }
  refresh();
  return { ok: true };
}
