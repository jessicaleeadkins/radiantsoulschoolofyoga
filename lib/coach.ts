// The Cue Coach: practice cueing out loud, ask about a cue, review a sequence, or find creative
// transitions, and get a scorecard. This file holds the rules (styles, levels, what's scored), the
// trauma-informed language check, the prompts sent to the AI, and how its reply is read back.

export const STYLES = [
  "Hatha",
  "Vinyasa",
  "Power Yoga",
  "Yin",
  "Restorative",
  "Kundalini",
  "Ashtanga",
  "Aerial Yoga",
  "Chair Yoga",
  "Beginner Yoga",
  "Gentle Yoga",
  "Prenatal",
  "Hot Yoga",
  "Yoga Nidra",
] as const;

export const CLASS_LEVELS = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
  { value: "all", label: "All levels" },
] as const;

export const MODES = [
  { value: "cue", label: "Practice a cue", scored: true },
  { value: "ask", label: "Ask about a cue", scored: false },
  { value: "sequence", label: "Review a sequence", scored: true },
  { value: "creative", label: "Creative transitions", scored: false },
  { value: "class", label: "Teach a class (pacing)", scored: true },
  { value: "dharma", label: "Dharma talk", scored: true },
] as const;

export type Mode = (typeof MODES)[number]["value"];
/** 200: basic trauma-informed alignment, breath and body. 300: also hands-on adjustments and meridians. */
export type Depth = "200" | "300";

/** Trainees practice at their program's depth; teachers choose. */
export function depthFor(program: string | null | undefined): Depth {
  return program === "300HR" ? "300" : "200";
}

/**
 * How much Cue Coach someone gets. Trainees and Teacher members: up to 10 practices a day. Staff: 50 a day.
 * Members and graduates without the Teacher membership: a 3-practice trial, once. Free accounts: none.
 */
export type CoachAccess = { kind: "daily"; limit: number } | { kind: "trial"; limit: number } | { kind: "none" };
export const COACH_TRIAL = 3;

export function coachAccess(me: { role: string; level: string }, teacherPlan: boolean): CoachAccess {
  if (me.role === "teacher" || me.role === "admin") return { kind: "daily", limit: 50 };
  if (me.level === "trainee" || teacherPlan) return { kind: "daily", limit: 10 };
  if (me.level === "member" || me.level === "alumni") return { kind: "trial", limit: COACH_TRIAL };
  return { kind: "none" };
}

/** Daily practices: 10 for trainees, more room for teachers trying it out. */
export function dailyLimit(role: string): number {
  return role === "teacher" || role === "admin" ? 50 : 10;
}

/** Poses for the sequence builder's suggestions (English, with Sanskrit). */
export const POSES = [
  "Easy Seat (Sukhasana)",
  "Hero Pose (Virasana)",
  "Child's Pose (Balasana)",
  "Tabletop (Bharmanasana)",
  "Cat-Cow (Marjaryasana-Bitilasana)",
  "Thread the Needle (Parsva Balasana)",
  "Downward-Facing Dog (Adho Mukha Svanasana)",
  "Puppy Pose (Uttana Shishosana)",
  "Mountain Pose (Tadasana)",
  "Upward Salute (Urdhva Hastasana)",
  "Standing Forward Fold (Uttanasana)",
  "Halfway Lift (Ardha Uttanasana)",
  "Chair Pose (Utkatasana)",
  "Low Lunge (Anjaneyasana)",
  "High Lunge (Ashta Chandrasana)",
  "Crescent Lunge Twist (Parivrtta Anjaneyasana)",
  "Warrior I (Virabhadrasana I)",
  "Warrior II (Virabhadrasana II)",
  "Warrior III (Virabhadrasana III)",
  "Humble Warrior (Baddha Virabhadrasana)",
  "Reverse Warrior (Viparita Virabhadrasana)",
  "Extended Side Angle (Utthita Parsvakonasana)",
  "Triangle Pose (Trikonasana)",
  "Revolved Triangle (Parivrtta Trikonasana)",
  "Half Moon (Ardha Chandrasana)",
  "Pyramid Pose (Parsvottanasana)",
  "Wide-Legged Forward Fold (Prasarita Padottanasana)",
  "Goddess Pose (Utkata Konasana)",
  "Tree Pose (Vrksasana)",
  "Eagle Pose (Garudasana)",
  "Dancer's Pose (Natarajasana)",
  "Garland Pose (Malasana)",
  "Plank Pose (Phalakasana)",
  "Knees-Chest-Chin (Ashtanga Namaskara)",
  "Four-Limbed Staff (Chaturanga Dandasana)",
  "Cobra Pose (Bhujangasana)",
  "Upward-Facing Dog (Urdhva Mukha Svanasana)",
  "Sphinx Pose (Salamba Bhujangasana)",
  "Locust Pose (Salabhasana)",
  "Bow Pose (Dhanurasana)",
  "Side Plank (Vasisthasana)",
  "Crow Pose (Bakasana)",
  "Camel Pose (Ustrasana)",
  "Bridge Pose (Setu Bandha Sarvangasana)",
  "Wheel Pose (Urdhva Dhanurasana)",
  "Supported Shoulder Stand (Salamba Sarvangasana)",
  "Plow Pose (Halasana)",
  "Fish Pose (Matsyasana)",
  "Pigeon Pose (Eka Pada Rajakapotasana)",
  "Lizard Pose (Utthan Pristhasana)",
  "Half Splits (Ardha Hanumanasana)",
  "Staff Pose (Dandasana)",
  "Seated Forward Fold (Paschimottanasana)",
  "Head-to-Knee (Janu Sirsasana)",
  "Bound Angle (Baddha Konasana)",
  "Wide-Angle Seated Fold (Upavistha Konasana)",
  "Seated Twist (Ardha Matsyendrasana)",
  "Cow Face (Gomukhasana)",
  "Boat Pose (Navasana)",
  "Happy Baby (Ananda Balasana)",
  "Supine Twist (Supta Matsyendrasana)",
  "Reclined Bound Angle (Supta Baddha Konasana)",
  "Legs Up the Wall (Viparita Karani)",
  "Corpse Pose (Savasana)",
  "Butterfly (Yin)",
  "Dragon (Yin)",
  "Sleeping Swan (Yin)",
  "Caterpillar (Yin)",
  "Saddle (Yin)",
  "Banana (Yin)",
  "Shoelace (Yin)",
  "Square Pose (Yin)",
  "Frog (Yin)",
  "Melting Heart (Yin)",
  "Sun Salutation A (Surya Namaskar A)",
  "Sun Salutation B (Surya Namaskar B)",
  "Seated Cat-Cow (chair)",
  "Seated Mountain (chair)",
  "Chair Warrior II (chair)",
  "Aerial Inversion (aerial)",
  "Aerial Cocoon (aerial)",
  "Ego Eradicator (Kundalini)",
  "Spinal Flex (Kundalini)",
  "Breath of Fire (Kapalabhati, Kundalini)",
] as const;

/** Asks the model to name poses the way the app's figures know them, so each one can be drawn. */
const POSE_NAMING = `For "from", "to" and the poses in "suggested_sequence", use a name from this list exactly when one fits (the app draws a figure for it), otherwise a plain pose name: ${POSES.filter((p) => !/aerial/i.test(p)).join("; ")}.`;

// ---------------------------------------------------------------------------------------------
// Trauma-informed language check: a quick, transparent scan the student sees right away, before
// the AI's feedback. It doesn't replace the AI's judgment; it shows the exact words to look at.

const DIRECTIVE: [RegExp, string][] = [
  [/\byou must\b/gi, "you might"],
  [/\byou should\b/gi, "you're welcome to"],
  [/\byou need to\b/gi, "you could"],
  [/\byou have to\b/gi, "if it feels right, you could"],
  [/\bmake sure (?:you|to)\b/gi, "you might notice"],
  [/\bdon'?t\b/gi, "an invitation phrased as what to do (e.g. \"soften\" instead of \"don't tense\")"],
  [/\bnever\b/gi, "an option rather than a rule"],
  [/\bpush (?:harder|through|deeper)\b/gi, "find what feels supportive today"],
  [/\bforce\b/gi, "ease"],
  [/\bjust relax\b/gi, "notice if there's any softening available"],
  [/\bcorrect(?:ly)? way\b/gi, "one option"],
  [/\bgood job\b|\bperfect\b/gi, "neutral, non-evaluative language"],
  [/\beveryone (?:should|can|will)\b/gi, "some of you might"],
  [/\bno pain,? no gain\b/gi, "honor your edge"],
  [/\bclose your eyes\b/gi, "close your eyes or soften your gaze"],
];

const INVITATIONAL =
  /\b(?:invite|invitation|you might|you may|you could|perhaps|if (?:it|that) feels|if you(?:'d)? like|option|choose|choice|notice|explore|welcome to|when you(?:'re)? ready|feel free|in your own time|soften your gaze)\b/gi;

export type LanguageCheck = {
  invitational: string[];
  directive: { phrase: string; suggestion: string }[];
};

export function languageCheck(text: string): LanguageCheck {
  const invitational = Array.from(new Set((text.match(INVITATIONAL) ?? []).map((m) => m.toLowerCase())));
  const directive: LanguageCheck["directive"] = [];
  const seen = new Set<string>();
  for (const [pattern, suggestion] of DIRECTIVE) {
    for (const m of text.match(pattern) ?? []) {
      const phrase = m.toLowerCase();
      if (seen.has(phrase)) continue;
      // "close your eyes" is fine when an option follows.
      if (phrase === "close your eyes" && /close your eyes,? or\b/i.test(text)) continue;
      seen.add(phrase);
      directive.push({ phrase, suggestion });
    }
  }
  return { invitational, directive };
}

// ---------------------------------------------------------------------------------------------
// What's scored. Each criterion is 0–5; the overall score is worked out here, not by the AI.

export type Criterion = { key: string; label: string };

export function criteriaFor(mode: Mode, depth: Depth, style: string, opts: { challenge?: boolean } = {}): Criterion[] {
  const nidra = style === "Yoga Nidra";
  const subtle = depth === "300" ? [{ key: "subtle_anatomy", label: "Subtle anatomy and meridians" }] : [];
  // Theme goes with every practice spoken in class; Sanskrit is coached at the 300-hour level only.
  // A challenge adds how well it was met.
  const sanskrit = depth === "300" ? [{ key: "sanskrit", label: "Sanskrit" }] : [];
  const tail: Criterion[] = [
    { key: "theme", label: "Weaving the theme" },
    ...sanskrit,
    ...(opts.challenge ? [{ key: "challenge", label: "Meets the challenge" }] : []),
  ];
  if (mode === "dharma") {
    return [
      { key: "message", label: "One clear message" },
      { key: "connection", label: "Connects to the practice" },
      { key: "inclusive", label: "Inclusive, non-dogmatic language" },
      { key: "voice", label: "Authentic personal voice" },
      { key: "accuracy", label: "Accurate to its sources" },
      { key: "pacing", label: "Length and pacing" },
      ...sanskrit,
      ...(opts.challenge ? [{ key: "challenge", label: "Meets the challenge" }] : []),
    ];
  }
  if (mode === "class") {
    return [
      { key: "pacing", label: "Pacing" },
      { key: "space", label: "Space for breath and stillness" },
      { key: "flow", label: "Flow and transitions" },
      { key: "trauma_informed", label: "Trauma-informed language" },
      nidra ? { key: "clarity", label: "Clear guidance" } : { key: "alignment", label: "Alignment" },
      { key: "breath", label: "Connection to breath" },
      ...subtle,
      ...tail,
    ];
  }
  if (mode === "sequence") {
    return [
      { key: "flow", label: "Flow" },
      { key: "transitions", label: "Transitions" },
      { key: "arc", label: "Warm-up, peak and cool-down" },
      { key: "balance", label: "Counterposes and balance" },
      { key: "level_fit", label: "Fits the class level" },
      { key: "style_fit", label: "Fits the style" },
      { key: "trauma_informed", label: "Trauma-informed language" },
      ...subtle,
      ...tail,
    ];
  }
  return [
    { key: "trauma_informed", label: "Trauma-informed language" },
    nidra ? { key: "pacing", label: "Pacing and guidance" } : { key: "alignment", label: "Alignment" },
    { key: "breath", label: "Connection to breath" },
    { key: "body", label: "Connection to body and sensation" },
    { key: "clarity", label: "Clear and well-ordered" },
    { key: "style_fit", label: "Fits the style and level" },
    ...(depth === "300"
      ? [
          { key: "subtle_anatomy", label: "Subtle anatomy and meridians" },
          ...(nidra ? [] : [{ key: "adjustments", label: "Hands-on adjustments (consent-based)" }]),
        ]
      : []),
    ...tail,
  ];
}

/** Words and words-per-minute from what was said and how long the speaking took. */
export function speakingStats(text: string, seconds: number | null | undefined): { words: number; seconds: number | null; wpm: number | null } {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const secs = typeof seconds === "number" && Number.isFinite(seconds) && seconds >= 5 ? Math.round(seconds) : null;
  return { words, seconds: secs, wpm: secs ? Math.round((words / secs) * 60) : null };
}

/** 0–100 from the criteria's 0–5 scores; criteria the coach couldn't judge are left out. */
export function overallScore(scores: { score: number | null }[]): number | null {
  const judged = scores.map((s) => s.score).filter((s): s is number => typeof s === "number");
  if (!judged.length) return null;
  return Math.round((judged.reduce((a, b) => a + b, 0) / (judged.length * 5)) * 100);
}

/** Turns a pasted sequence into a list of poses: one per line or comma, numbering and timings removed. */
export function parseSequence(text: string): string[] {
  return text
    .split(/\n|,|;|→|->|>/)
    .map((p) =>
      p
        .replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "")
        .replace(/\(\s*\d+\s*(?:breaths?|min(?:ute)?s?|sec(?:ond)?s?|x)\s*\)/gi, "")
        .replace(/\s+[-–]\s*\d+\s*(?:breaths?|min(?:ute)?s?|sec(?:ond)?s?)\s*$/i, "")
        .trim(),
    )
    .filter(Boolean)
    .slice(0, 80);
}

/** Minutes a practice counts toward hours: the real time spent, capped (15 a cue or Dharma talk, 30 a sequence, 60 a class). */
const MINUTE_CAPS: Partial<Record<Mode, number>> = { cue: 15, sequence: 30, class: 60, dharma: 15 };

export function practiceMinutes(mode: Mode, startedAt: number | null, now: number = Date.now()): number | null {
  const cap = MINUTE_CAPS[mode];
  if (!cap) return null;
  if (!startedAt || !Number.isFinite(startedAt) || startedAt > now) return 1;
  return Math.min(Math.max(Math.round((now - startedAt) / 60000), 1), cap);
}

// ---------------------------------------------------------------------------------------------
// The prompts.

export const VOICE = `You are the Cue Coach for Radiant Soul School of Yoga, a Yoga Alliance teacher training. You coach yoga teacher trainees as a warm, experienced lead trainer: encouraging, specific, honest, never harsh. Write in plain, friendly language.

Radiant Soul's cueing standards:
- Trauma-informed: invitational, not commanding ("you might", "if it feels right", "you're welcome to"); offer choices and options; support agency and interoception ("notice", "feel"); predictable, clear instructions; no assumptions about bodies, ability, gender or history; no praise or judgment of bodies ("good", "perfect"); offer eyes-open or soften-the-gaze options; never require touch; avoid words like must, should, have to, push, force, just relax, correct way.
- Alignment-driven: cue from the foundation up (what touches the floor first), then the line of the body; one action at a time; safe joint stacking; offer props and variations.
- Breath: link movement to breath (inhale to lengthen or rise, exhale to fold, twist or ground) and invite awareness of the breath in the shape.
- Body: invite sensation and presence ("notice the stretch along...", "feel the floor beneath...").`;

const DEPTH_200 = `This trainee is in the 200-hour training. Keep coaching at a foundational level: general, basic, trauma-informed alignment language with consistent connection to breath and body. Do not expect subtle anatomy or hands-on adjustments.`;

export const DEPTH_300 = `This trainee is in the 300-hour advanced training. Coach at an advanced level. In addition to the 200-hour standards, expect and teach:
- Subtle anatomy, especially the meridians (e.g. Liver/Gallbladder along the inner and outer legs and hips; Kidney/Urinary Bladder along the back body and spine; Lung/Large Intestine and Heart/Small Intestine through the chest, shoulders and arms; Stomach/Spleen along the front body), and where relevant nadis, chakras, vayus, bandhas and koshas. Weave these in gently and accurately; don't overload a single cue.
- Hands-on adjustments: name the assist that fits, always consent-based (ask first or use consent cards, describe what the touch will be, offer a verbal or prop alternative, never adjust into pain, check in and release slowly).`;

function styleNotes(style: string): string {
  const notes: Record<string, string> = {
    Vinyasa: "Vinyasa: breath-synchronised movement, one breath per movement in flows, smooth transitions are central.",
    "Power Yoga": "Power Yoga: strength and heat with intensity options; still invitational, offer ways to rest.",
    Yin: "Yin: long passive holds (typically 3–5 minutes), muscles soft, target areas rather than alignment perfection, meridian focus, careful entries and exits, rebound time between shapes.",
    Restorative: "Restorative: fully supported shapes with props, long holds, comfort and safety first, minimal effort.",
    Kundalini: "Kundalini: kriyas, breath work (e.g. breath of fire, long deep breathing), mantra, mudra, bandhas, eye focus; cue timing and breath clearly and offer gentler breath options.",
    Ashtanga: "Ashtanga: set series, vinyasa counts and tristana (breath, bandha, drishti); still offer modifications invitationally.",
    "Aerial Yoga": "Aerial Yoga: hammock height, wraps and safety checks, clear entry and exit, spotting cues, options to stay grounded.",
    "Chair Yoga": "Chair Yoga: seated and chair-supported variations, stable chair, feet grounded, accessible options for every body.",
    "Beginner Yoga": "Beginner Yoga: simple English names first, fewer instructions at a time, lots of options and reassurance.",
    "Gentle Yoga": "Gentle Yoga: slow pace, accessible shapes, plenty of rest and support.",
    Prenatal: "Prenatal: no deep closed twists or prone poses later in pregnancy, widen stance, avoid overheating, honor each person's experience and their care provider's guidance.",
    "Hot Yoga": "Hot Yoga: hydration and rest invitations, slower transitions, watch for overheating.",
    "Yoga Nidra": "Yoga Nidra: guided relaxation rather than poses: settling, sankalpa (intention), rotation of awareness through the body, breath awareness, sensations and images, returning gently. Judge pacing, clarity and safety of guidance instead of alignment; always offer an anchor (breath, sound) and the choice to open the eyes.",
    Hatha: "Hatha: holds of several breaths with clear alignment, balance of effort and ease.",
  };
  return notes[style] ?? "";
}

function levelNote(level: string): string {
  if (level === "beginner") return "Class level: beginner. Prefer simple, accessible poses and plain-language cues.";
  if (level === "intermediate") return "Class level: intermediate.";
  if (level === "advanced") return "Class level: advanced. Stronger poses are fine with options to scale back.";
  return "Class level: all levels. Offer options for different bodies and experience.";
}

export type CoachRequest = {
  mode: Mode;
  style: string;
  classLevel: string;
  depth: Depth;
  pose?: string | null;
  text: string;
  /** The class theme or intention, if they have one. */
  theme?: string | null;
  /** A challenge their teacher set, if this practice answers one. */
  challenge?: { title: string; prompt: string } | null;
  /** How long they spoke, for pacing (class and Dharma talk). */
  seconds?: number | null;
};

const JSON_RULES = `Reply with JSON only (no markdown, no code fences), exactly in this shape.`;

const SANSKRIT_RULES = `Sanskrit: note every Sanskrit term they used, whether it was used and (from the spelling of the transcript) likely pronounced correctly, and whether the English was offered alongside so everyone is included. If they used none, give "sanskrit" a null score and suggest one or two terms that would fit naturally.`;

const SANSKRIT_SHAPE = `"sanskrit_used": [{"term": "the term", "ok": true or false, "note": "meaning, pronunciation hint, or a correction"}]`;

export function buildMessages(r: CoachRequest): { role: "system" | "user"; content: string }[] {
  const system = [VOICE, r.depth === "300" ? DEPTH_300 : DEPTH_200, styleNotes(r.style), levelNote(r.classLevel)].filter(Boolean).join("\n\n");
  const criteria = criteriaFor(r.mode, r.depth, r.style, { challenge: Boolean(r.challenge) });
  const context = [
    r.theme
      ? `Their class theme or intention: "${r.theme}". Judge how naturally and consistently it's woven in ("theme" score).`
      : `They didn't name a theme. If one comes through anyway, score "theme" on it; otherwise give "theme" a null score.`,
    r.challenge ? `Their teacher set this challenge, "${r.challenge.title}": ${r.challenge.prompt}\nScore "challenge" on how fully they met it.` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const sanskritRules = r.depth === "300" ? SANSKRIT_RULES : "Don't comment on Sanskrit at this level.";
  const sanskritShape = r.depth === "300" ? `\n  ${SANSKRIT_SHAPE},` : "";
  const stats = speakingStats(r.text, r.seconds);
  const timing = stats.seconds
    ? `They spoke ${stats.words} words in ${Math.floor(stats.seconds / 60)}m ${stats.seconds % 60}s (about ${stats.wpm} words a minute).`
    : `Speaking time wasn't measured (they may have typed), so judge pacing from the words, breath counts and holds.`;
  const scoreShape = `"scores": [${criteria.map((c) => `{"key": "${c.key}", "score": 0-5 or null if it can't be judged, "note": "one sentence"}`).join(", ")}]`;

  let task: string;
  if (r.mode === "cue") {
    task = `The trainee spoke this cue${r.pose ? ` for ${r.pose}` : ""} in a ${r.style} class. It may be a speech-to-text transcript, so ignore small transcription slips.

"""${r.text}"""

${context}
${sanskritRules}

Score it against the standards. ${JSON_RULES}
{
  ${scoreShape},${sanskritShape}
  "strengths": ["2-3 specific things that worked, quoting their words where you can"],
  "improvements": ["2-4 specific, kind suggestions"],
  "rewrites": [{"original": "a phrase they used", "better": "a trauma-informed rewrite"}],
  "example_cue": "a model cue for the same pose and style at this training level, 60-140 words, written to be spoken"${
    r.depth === "300" ? `,\n  "adjustment": "one consent-based hands-on adjustment for this pose, with the consent step and a no-touch alternative",\n  "subtle_anatomy": "1-2 sentences on the meridians or energy lines this pose works, phrased as a cue"` : ""
  }
}`;
  } else if (r.mode === "sequence") {
    task = `The trainee wrote this ${r.style} sequence for a ${r.classLevel === "all" ? "mixed-level" : r.classLevel} class. It may include cues, timings or notes.

"""${r.text}"""

${context}
${sanskritRules}

Review the order of poses, how each transition flows into the next, the arc of the class, counterposes and safety for the level. If cues are included, also judge their language; if not, give trauma_informed a null score. ${JSON_RULES}
{
  ${scoreShape},${sanskritShape}
  "strengths": ["2-3 specific things that work"],
  "improvements": ["2-4 specific suggestions"],
  "transitions": [{"from": "pose", "to": "next pose", "verdict": "smooth" or "rough", "why": "short reason, only for rough ones", "try": "a better transition or bridging pose, only for rough ones"}],
  "suggested_sequence": ["the improved order of poses, keeping their intent"]
}
List every consecutive pair in "transitions". ${POSE_NAMING}`;
  } else if (r.mode === "creative") {
    task = `The trainee wants creative, non-standard transitions for a ${r.style} class. Their request:

"""${r.text}"""

Offer 3-5 creative transitions that are safe for the level, unusual but flowing (spirals, circles, floor-based shifts, wave movements, prop or wall ideas, level changes), each with a short trauma-informed spoken cue and the breath. ${JSON_RULES}
{
  "ideas": [{"name": "short name", "from": "starting pose", "to": "ending pose", "how": "the movement, step by step in 1-3 sentences", "cue": "the spoken cue", "breath": "inhale/exhale pattern", "watch_for": "one safety note"}]
}
${POSE_NAMING}`;
  } else if (r.mode === "class") {
    task = `The trainee taught part of a ${r.style} class out loud, as if to real students. This is a speech-to-text transcript; ignore small slips.

"""${r.text}"""

${timing}
For yoga instruction, roughly 90-130 words a minute suits active flow, slower (60-100) suits holds, Yin, restorative and relaxation, and silence for breath is part of good pacing. Judge pacing, space for breath and stillness, how the sequence flows, and the cueing standards.
${context}
${sanskritRules}

${JSON_RULES}
{
  ${scoreShape},${sanskritShape}
  "pacing": {"verdict": "rushed" or "steady" or "slow", "notes": ["2-4 specific notes on timing: where to slow down, pause for breath, or move on"]},
  "strengths": ["2-3 specific things that worked"],
  "improvements": ["2-4 specific suggestions"],
  "rewrites": [{"original": "a phrase they used", "better": "a trauma-informed rewrite"}]
}`;
  } else if (r.mode === "dharma") {
    task = `The trainee practiced a dharma talk (a short theme talk to open or close a ${r.style} class). This may be a speech-to-text transcript; ignore small slips.

"""${r.text}"""

${timing}
A dharma talk usually lands best at 1-3 minutes (roughly 120-400 spoken words), with one clear message, a personal and relatable entry point, an invitation (not instruction) for how students might carry it into the practice, inclusive and non-dogmatic language that respects every belief and background, and accurate attribution if it draws on texts such as the Yoga Sutras or the Bhagavad Gita.
${r.theme ? `Their intended theme: "${r.theme}".` : ""}
${r.challenge ? `Their teacher set this challenge, "${r.challenge.title}": ${r.challenge.prompt}\nScore "challenge" on how fully they met it.` : ""}
${sanskritRules}

${JSON_RULES}
{
  ${scoreShape},${sanskritShape}
  "strengths": ["2-3 specific things that worked"],
  "improvements": ["2-4 specific suggestions"],
  "threads": ["3 short ways to weave this theme through the class: one for the opening, one at the peak, one in savasana"],
  "tightened": "their talk, refined in their own voice and kept to about 60-120 seconds when spoken"
}`;
  } else {
    task = `The trainee has a question about cueing in a ${r.style} class${r.pose ? `, about ${r.pose}` : ""}:

"""${r.text}"""

Answer as their lead trainer, practically and briefly, at their training level. Include an example cue when it helps. ${JSON_RULES}
{
  "answer": "the answer, 80-220 words, plain text with short paragraphs",
  "example_cue": "an example cue if helpful, otherwise empty"
}`;
  }
  return [
    { role: "system", content: system },
    { role: "user", content: task },
  ];
}

// ---------------------------------------------------------------------------------------------
// Reading the AI's reply.

export type ScoredCriterion = Criterion & { score: number | null; note: string };

export type CoachResult = {
  scores?: ScoredCriterion[];
  overall?: number | null;
  strengths?: string[];
  improvements?: string[];
  rewrites?: { original: string; better: string }[];
  example_cue?: string;
  adjustment?: string;
  subtle_anatomy?: string;
  transitions?: { from: string; to: string; verdict: "smooth" | "rough"; why?: string; try?: string }[];
  suggested_sequence?: string[];
  ideas?: { name: string; from: string; to: string; how: string; cue: string; breath: string; watch_for: string }[];
  answer?: string;
  sanskrit_used?: { term: string; ok: boolean; note: string }[];
  pacing?: { verdict: "rushed" | "steady" | "slow"; notes: string[]; wpm?: number | null; seconds?: number | null };
  threads?: string[];
  tightened?: string;
  /** A hands-on assist practice: what they chose, and the teacher-approved answer. */
  assist?: {
    pose: string;
    title: string;
    situation: string;
    touched: boolean;
    hands: Record<string, string>;
    consent: string;
    cue: string;
    key: {
      should_touch: boolean;
      regions: string[];
      directions: Record<string, string>;
      key_cue: string | null;
      alternative: string | null;
      why: string | null;
      contraindications: string | null;
    };
  };
};

const str = (v: unknown, max = 2000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const strs = (v: unknown, n = 8) => (Array.isArray(v) ? v.map((x) => str(x, 600)).filter(Boolean).slice(0, n) : []);

/** Pulls the JSON object out of the reply, keeps only known fields, and clamps scores to 0–5. */
export function parseCoachReply(raw: string, r: Pick<CoachRequest, "mode" | "depth" | "style" | "challenge">): CoachResult | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
  const out: CoachResult = {};

  const scored = r.mode === "cue" || r.mode === "sequence" || r.mode === "class" || r.mode === "dharma";
  if (scored) {
    const given = Array.isArray(data.scores) ? (data.scores as Record<string, unknown>[]) : [];
    out.scores = criteriaFor(r.mode, r.depth, r.style, { challenge: Boolean(r.challenge) }).map((c) => {
      const g = given.find((x) => x && x.key === c.key);
      const n = g && typeof g.score === "number" && Number.isFinite(g.score) ? Math.min(Math.max(Math.round(g.score), 0), 5) : null;
      return { ...c, score: n, note: str(g?.note, 400) };
    });
    if (out.scores.every((s) => s.score === null)) return null;
    out.overall = overallScore(out.scores);
    out.strengths = strs(data.strengths, 4);
    out.improvements = strs(data.improvements, 5);
    out.sanskrit_used = (r.depth === "300" && Array.isArray(data.sanskrit_used) ? data.sanskrit_used : [])
      .map((x: Record<string, unknown>) => ({ term: str(x?.term, 80), ok: x?.ok !== false, note: str(x?.note, 300) }))
      .filter((x: { term: string }) => x.term)
      .slice(0, 12);
  }
  if (r.mode === "class") {
    const p = (data.pacing ?? {}) as Record<string, unknown>;
    const verdict = p.verdict === "rushed" || p.verdict === "slow" ? p.verdict : "steady";
    out.pacing = { verdict, notes: strs(p.notes, 5) };
  }
  if (r.mode === "dharma") {
    out.threads = strs(data.threads, 4);
    out.tightened = str(data.tightened, 4000);
  }
  if (r.mode === "cue" || r.mode === "class") {
    out.rewrites = (Array.isArray(data.rewrites) ? data.rewrites : [])
      .map((x: Record<string, unknown>) => ({ original: str(x?.original, 300), better: str(x?.better, 300) }))
      .filter((x: { original: string; better: string }) => x.original && x.better)
      .slice(0, 6);
    if (r.mode === "cue") out.example_cue = str(data.example_cue, 1500);
    if (r.mode === "cue" && r.depth === "300") {
      out.adjustment = str(data.adjustment, 800);
      out.subtle_anatomy = str(data.subtle_anatomy, 800);
    }
  }
  if (r.mode === "sequence") {
    out.transitions = (Array.isArray(data.transitions) ? data.transitions : [])
      .map((x: Record<string, unknown>) => ({
        from: str(x?.from, 120),
        to: str(x?.to, 120),
        verdict: x?.verdict === "rough" ? ("rough" as const) : ("smooth" as const),
        why: str(x?.why, 300) || undefined,
        try: str(x?.try, 300) || undefined,
      }))
      .filter((x: { from: string; to: string }) => x.from && x.to)
      .slice(0, 80);
    out.suggested_sequence = strs(data.suggested_sequence, 80);
  }
  if (r.mode === "creative") {
    out.ideas = (Array.isArray(data.ideas) ? data.ideas : [])
      .map((x: Record<string, unknown>) => ({
        name: str(x?.name, 80),
        from: str(x?.from, 120),
        to: str(x?.to, 120),
        how: str(x?.how, 600),
        cue: str(x?.cue, 800),
        breath: str(x?.breath, 200),
        watch_for: str(x?.watch_for, 300),
      }))
      .filter((x: { name: string; how: string }) => x.name && x.how)
      .slice(0, 6);
    if (!out.ideas.length) return null;
  }
  if (r.mode === "ask") {
    out.answer = str(data.answer, 3000);
    out.example_cue = str(data.example_cue, 1500);
    if (!out.answer) return null;
  }
  return out;
}

/** Midnight in New York, as a moment in time: the daily practice limit resets then. */
export function startOfEasternDay(now: Date = new Date()): Date {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  const offset = wall - Math.floor(now.getTime() / 1000) * 1000;
  return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day) - offset);
}

export function modeLabel(mode: string): string {
  if (mode === "assist") return "Hands-on assist";
  return MODES.find((m) => m.value === mode)?.label ?? "Practice";
}

/** How each kind of practice is named and described on the Coach home. */
export const MODE_INFO: Record<Mode, { title: string; blurb: string; icon: "mic" | "users" | "quote" | "flow" | "sparkle" | "chat" }> = {
  cue: { title: "Cue a pose", blurb: "Cue one pose out loud and get a scorecard", icon: "mic" },
  class: { title: "Teach a class", blurb: "Teach a stretch of class; we time your pacing", icon: "users" },
  dharma: { title: "Dharma talk", blurb: "Practice the theme talk you open or close with", icon: "quote" },
  sequence: { title: "Review a sequence", blurb: "Check your flow and transitions", icon: "flow" },
  creative: { title: "Creative transitions", blurb: "Fresh ways from one pose to another", icon: "sparkle" },
  ask: { title: "Ask a question", blurb: "Anything about cueing, free of a score", icon: "chat" },
};

export function isMode(value: unknown): value is Mode {
  return typeof value === "string" && MODES.some((m) => m.value === value);
}
