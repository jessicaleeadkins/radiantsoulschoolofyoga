// Hands-on assists practice (300-hour): where the hands go, which way they guide, and whether to touch at all.
// Hand placement is scored against the teacher-approved key; consent and the spoken cue are coached by the AI.

import { DEPTH_300, VOICE, overallScore, type CoachResult } from "@/lib/coach";

export const REGIONS = [
  { key: "shoulders", label: "Tops of the shoulders" },
  { key: "shoulder-blades", label: "Shoulder blades" },
  { key: "upper-arms", label: "Upper arms" },
  { key: "hands", label: "Hands and wrists" },
  { key: "ribs", label: "Side ribs" },
  { key: "lower-back", label: "Lower back" },
  { key: "sacrum", label: "Sacrum" },
  { key: "hips", label: "Hips and pelvis" },
  { key: "thighs", label: "Tops of the thighs" },
  { key: "backs-of-thighs", label: "Backs of the thighs" },
  { key: "knees", label: "Knees" },
  { key: "shins", label: "Shins" },
  { key: "feet", label: "Feet and ankles" },
] as const;
export type Region = (typeof REGIONS)[number]["key"];

export const DIRECTIONS = [
  { key: "ground", label: "Ground down" },
  { key: "lengthen", label: "Lengthen away" },
  { key: "rotate", label: "Guide a turn" },
  { key: "lift", label: "Lift gently" },
  { key: "steady", label: "Steady, no pressure" },
] as const;
export type Direction = (typeof DIRECTIONS)[number]["key"];

export const regionLabel = (k: string) => REGIONS.find((r) => r.key === k)?.label ?? k;
export const directionLabel = (k: string) => DIRECTIONS.find((d) => d.key === k)?.label ?? k;
export const isRegion = (k: unknown): k is Region => REGIONS.some((r) => r.key === k);
export const isDirection = (k: unknown): k is Direction => DIRECTIONS.some((d) => d.key === k);

/** What the trainee chose. */
export type AssistAnswer = {
  touch: boolean;
  consent: string;
  /** Region → direction, when touching. */
  hands: Partial<Record<Region, Direction>>;
  /** The spoken cue, or (not touching) the verbal cue or prop they'd offer instead. */
  cue: string;
};

/** The teacher-approved answer. */
export type AssistKey = {
  should_touch: boolean;
  regions: Region[];
  directions: Partial<Record<Region, Direction>>;
  key_cue: string | null;
  alternative: string | null;
  why: string | null;
  contraindications: string | null;
};

/** Cleans what the form sends: known regions and directions only. */
export function readAnswer(input: unknown): AssistAnswer | null {
  if (!input || typeof input !== "object") return null;
  const i = input as Record<string, unknown>;
  const hands: Partial<Record<Region, Direction>> = {};
  if (i.hands && typeof i.hands === "object") {
    for (const [k, v] of Object.entries(i.hands as Record<string, unknown>)) if (isRegion(k) && isDirection(v)) hands[k] = v;
  }
  const touch = i.touch === true;
  return {
    touch,
    consent: String(i.consent ?? "").trim().slice(0, 1500),
    hands: touch ? hands : {},
    cue: String(i.cue ?? "").trim().slice(0, 2000),
  };
}

export type Placement = {
  decision: boolean;
  matched: Region[];
  missed: Region[];
  extra: Region[];
  /** Correct regions whose direction also matched. */
  sameWay: Region[];
  /** 0–5 for each part, null where it doesn't apply. */
  scores: { decision: number; placement: number | null; direction: number | null };
  /** Touched when the key says not to. */
  unsafe: boolean;
};

/** Scores the choice to touch, where the hands went and which way, against the key. */
export function gradePlacement(a: AssistAnswer, k: AssistKey): Placement {
  const chosen = Object.keys(a.hands) as Region[];
  const decision = a.touch === k.should_touch;
  if (!k.should_touch) {
    return {
      decision,
      matched: [],
      missed: [],
      extra: chosen,
      sameWay: [],
      scores: { decision: decision ? 5 : 0, placement: null, direction: null },
      unsafe: a.touch,
    };
  }
  if (!a.touch) {
    return { decision, matched: [], missed: k.regions, extra: [], sameWay: [], scores: { decision: 0, placement: 0, direction: null }, unsafe: false };
  }
  const matched = chosen.filter((r) => k.regions.includes(r));
  const missed = k.regions.filter((r) => !chosen.includes(r));
  const extra = chosen.filter((r) => !k.regions.includes(r));
  // F1 of the regions: rewards finding the right places and not adding others.
  const precision = chosen.length ? matched.length / chosen.length : 0;
  const recall = k.regions.length ? matched.length / k.regions.length : 0;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  const sameWay = matched.filter((r) => !k.directions[r] || k.directions[r] === a.hands[r]);
  return {
    decision,
    matched,
    missed,
    extra,
    sameWay,
    scores: {
      decision: 5,
      placement: Math.round(f1 * 5),
      direction: matched.length ? Math.round((sameWay.length / matched.length) * 5) : 0,
    },
    unsafe: false,
  };
}

export type AssistScenario = { id: string; pose: string; title: string; situation: string };

/** Asks the coach about the parts a key can't score: consent and the words. */
export function assistFeedbackMessages(s: AssistScenario, k: AssistKey, a: AssistAnswer, p: Placement) {
  const answer = a.touch
    ? `They chose to assist with touch.
Consent, in their words: """${a.consent || "(nothing written)"}"""
Hands: ${Object.entries(a.hands).map(([r, d]) => `${regionLabel(r)} (${directionLabel(d)})`).join("; ") || "(none chosen)"}
Spoken cue with the touch: """${a.cue || "(nothing written)"}"""`
    : `They chose not to touch.
What they'd offer instead (verbal cue or prop): """${a.cue || "(nothing written)"}"""`;
  const key = k.should_touch
    ? `The teacher-approved assist: hands on ${k.regions.map((r) => `${regionLabel(r)}${k.directions[r] ? ` (${directionLabel(k.directions[r]!)})` : ""}`).join(", ")}. Model cue: ${k.key_cue ?? "-"}.`
    : `The teacher-approved answer is NOT to touch here. Instead: ${k.alternative ?? "-"}.`;
  const task = `A 300-hour trainee is practicing a hands-on assist.

Pose: ${s.pose}
Situation: ${s.situation}

${answer}

${key}
Why: ${k.why ?? "-"}
Contraindications: ${k.contraindications ?? "-"}
Hand placement was scored separately against the key: matched ${p.matched.map(regionLabel).join(", ") || "none"}; missed ${p.missed.map(regionLabel).join(", ") || "none"}; extra ${p.extra.map(regionLabel).join(", ") || "none"}.${p.unsafe ? " They chose to touch where the key says not to: name the risk kindly and clearly." : ""}

Coach the words. Score 0-5:
- "consent": asking first in plain, invitational words, saying what the touch will be, that they can say no or change their mind at any time, and checking in. ${a.touch ? "" : "They didn't touch: score how well they respected the student's choice and offered options (5 if the no-touch call fits the situation)."}
- "cue": ${a.touch ? "the spoken cue with the touch: trauma-informed, one clear action, linked to breath." : "the verbal cue or prop they offered instead: clear, kind, and useful for this student."}
Reply with JSON only (no markdown, no code fences), exactly in this shape:
{
  "consent": {"score": 0, "note": "one or two sentences"},
  "cue": {"score": 0, "note": "one or two sentences"},
  "strengths": ["1-3 specific things that worked"],
  "improvements": ["1-3 specific, kind suggestions"],
  "safety": "one sentence on safety for this student, or an empty string"
}`;
  return [
    { role: "system" as const, content: `${VOICE}\n\n${DEPTH_300}` },
    { role: "user" as const, content: task },
  ];
}

const str = (v: unknown, max = 600) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const strs = (v: unknown, n = 3) => (Array.isArray(v) ? v.map((x) => str(x)).filter(Boolean).slice(0, n) : []);
const score = (v: unknown) => {
  const n = (v as { score?: unknown } | undefined)?.score;
  return typeof n === "number" && Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 0), 5) : null;
};

/** The assist scorecard: placement from the key, consent and the cue from the coach. */
export function assistResult(raw: string, s: AssistScenario, k: AssistKey, a: AssistAnswer, p: Placement): CoachResult | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
  const consent = score(data.consent);
  const cue = score(data.cue);
  if (consent === null && cue === null) return null;
  const note = (x: unknown) => str((x as { note?: unknown } | undefined)?.note, 400);
  const scores = [
    {
      key: "decision",
      label: "Touch or not",
      score: p.scores.decision,
      note: p.decision
        ? k.should_touch
          ? "Touch fits here, and you chose it."
          : "Right call: touch isn't the answer here."
        : k.should_touch
          ? "A hands-on assist would help here."
          : "This student is better served without touch.",
    },
    ...(p.scores.placement === null
      ? []
      : [
          {
            key: "placement",
            label: "Where your hands go",
            score: p.scores.placement,
            note: [
              p.matched.length ? `Right: ${p.matched.map(regionLabel).join(", ")}.` : "",
              p.missed.length ? `Also: ${p.missed.map(regionLabel).join(", ")}.` : "",
              p.extra.length ? `Not needed: ${p.extra.map(regionLabel).join(", ")}.` : "",
            ]
              .filter(Boolean)
              .join(" "),
          },
        ]),
    ...(p.scores.direction === null || !a.touch
      ? []
      : [{ key: "direction", label: "Which way you guide", score: p.scores.direction, note: `${p.sameWay.length} of ${p.matched.length} guided the same way as the key.` }]),
    { key: "consent", label: "Consent", score: consent, note: note(data.consent) },
    { key: "cue", label: a.touch ? "Spoken cue" : "Your alternative", score: cue, note: note(data.cue) },
  ];
  const safety = str(data.safety, 400);
  return {
    scores,
    overall: overallScore(scores),
    strengths: strs(data.strengths),
    improvements: [...(safety ? [safety] : []), ...strs(data.improvements)].slice(0, 4),
    assist: {
      pose: s.pose,
      title: s.title,
      situation: s.situation,
      touched: a.touch,
      hands: a.hands as Record<string, string>,
      consent: a.consent,
      cue: a.cue,
      key: { ...k, directions: k.directions as Record<string, string> },
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Drafting scenarios for a teacher to check and approve.

export function draftMessages(pose: string, count: number, includeNoTouch: boolean, note: string) {
  const task = `Draft ${count} hands-on assist practice scenarios for 300-hour yoga teacher trainees, for this pose: ${pose}.
${note ? `The teacher adds: ${note}\n` : ""}Each scenario describes one student in the pose, with something an assist could help (or not). Keep them realistic and varied (alignment, effort, grounding, length, a nervous student). ${
    includeNoTouch
      ? "Make at least one a case where touch is NOT right (an injury, pregnancy, signs of trauma or anxiety, the student declined touch, pain) and the answer is a verbal cue or a prop."
      : ""
  }
For touch scenarios, choose the hand placements only from these regions: ${REGIONS.map((r) => r.key).join(", ")}; and for each, a direction from: ${DIRECTIONS.map((d) => d.key).join(", ")}. Use 1-3 regions. Never place hands on the front of the body, the chest, the inner thighs, the neck or the head, and never press on the knee joint or the low back in a forward fold.
Reply with JSON only (no markdown, no code fences), exactly in this shape:
{"scenarios": [{"title": "4-8 words", "situation": "2-3 sentences the trainee reads", "should_touch": true, "regions": ["sacrum"], "directions": {"sacrum": "lengthen"}, "key_cue": "the spoken cue with the touch, trauma-informed", "alternative": "a verbal cue or prop alternative (required when should_touch is false; a good no-touch option otherwise)", "why": "1-3 sentences: why this assist (or no touch) fits", "contraindications": "when not to give this assist"}]}`;
  return [
    { role: "system" as const, content: `${VOICE}\n\n${DEPTH_300}` },
    { role: "user" as const, content: task },
  ];
}

export type Draft = Omit<AssistKey, "regions"> & { title: string; situation: string; regions: Region[] };

/** Keeps the drafts that make sense: known regions and directions, and a no-touch alternative where needed. */
export function parseDrafts(raw: string): Draft[] {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return [];
  let data: { scenarios?: unknown };
  try {
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return [];
  }
  const list = Array.isArray(data.scenarios) ? (data.scenarios as Record<string, unknown>[]) : [];
  const out: Draft[] = [];
  for (const d of list.slice(0, 6)) {
    const should_touch = d.should_touch !== false;
    const regions = should_touch ? [...new Set((Array.isArray(d.regions) ? d.regions : []).filter(isRegion))].slice(0, 4) : [];
    const directions: Partial<Record<Region, Direction>> = {};
    const given = (d.directions && typeof d.directions === "object" ? d.directions : {}) as Record<string, unknown>;
    for (const r of regions) if (isDirection(given[r])) directions[r] = given[r] as Direction;
    const draft: Draft = {
      title: str(d.title, 160),
      situation: str(d.situation, 1500),
      should_touch,
      regions,
      directions,
      key_cue: str(d.key_cue, 1000) || null,
      alternative: str(d.alternative, 1000) || null,
      why: str(d.why, 2000) || null,
      contraindications: str(d.contraindications, 1000) || null,
    };
    if (!draft.title || !draft.situation) continue;
    if (should_touch && regions.length === 0) continue;
    if (!should_touch && !draft.alternative) continue;
    out.push(draft);
  }
  return out;
}
