import {
  coachAccess,
  isMode,
  MODE_INFO,
  MODES,
  buildMessages,
  criteriaFor,
  dailyLimit,
  depthFor,
  languageCheck,
  overallScore,
  parseCoachReply,
  parseSequence,
  practiceMinutes,
  speakingStats,
  startOfEasternDay,
} from "@/lib/coach";

describe("languageCheck", () => {
  it("finds commanding words and suggests invitational ones", () => {
    const r = languageCheck("You must lift your arms. Don't lock your knees. Push harder!");
    expect(r.directive.map((d) => d.phrase)).toEqual(["you must", "don't", "push harder"]);
    expect(r.directive[0].suggestion).toBe("you might");
  });
  it("notices invitational language", () => {
    const r = languageCheck("You might notice your breath. If it feels right, explore an option with a block.");
    expect(r.invitational).toEqual(expect.arrayContaining(["you might", "notice", "if it feels", "explore", "option"]));
    expect(r.directive).toEqual([]);
  });
  it("lets 'close your eyes' pass when an option follows", () => {
    expect(languageCheck("Close your eyes, or soften your gaze.").directive).toEqual([]);
    expect(languageCheck("Close your eyes.").directive[0].phrase).toBe("close your eyes");
  });
});

describe("levels and limits", () => {
  it("coaches 300HR trainees at the advanced depth", () => {
    expect(depthFor("300HR")).toBe("300");
    expect(depthFor("200HR")).toBe("200");
    expect(depthFor(null)).toBe("200");
  });
  it("gives trainees 10 practices a day", () => {
    expect(dailyLimit("student")).toBe(10);
    expect(dailyLimit("teacher")).toBe(50);
  });
  it("adds meridians and hands-on adjustments at 300 hours", () => {
    expect(criteriaFor("cue", "200", "Hatha").map((c) => c.key)).toEqual([
      "trauma_informed",
      "alignment",
      "breath",
      "body",
      "clarity",
      "style_fit",
      "theme",
    ]);
    expect(criteriaFor("cue", "300", "Hatha").map((c) => c.key)).toContain("adjustments");
    expect(criteriaFor("cue", "300", "Hatha").map((c) => c.key)).toContain("subtle_anatomy");
  });
  it("judges Yoga Nidra on pacing, not alignment, and without adjustments", () => {
    const keys = criteriaFor("cue", "300", "Yoga Nidra").map((c) => c.key);
    expect(keys).toContain("pacing");
    expect(keys).not.toContain("alignment");
    expect(keys).not.toContain("adjustments");
  });
  it("scores sequences on flow and transitions", () => {
    expect(criteriaFor("sequence", "200", "Vinyasa").map((c) => c.key)).toEqual(
      expect.arrayContaining(["flow", "transitions", "arc", "balance", "level_fit"]),
    );
  });
});

describe("overallScore", () => {
  it("is out of 100 and leaves out what couldn't be judged", () => {
    expect(overallScore([{ score: 5 }, { score: 3 }, { score: null }])).toBe(80);
    expect(overallScore([{ score: null }])).toBeNull();
  });
});

describe("parseSequence", () => {
  it("reads one pose per line or comma, without numbers or timings", () => {
    expect(parseSequence("1. Child's Pose (5 breaths)\n2) Cat-Cow\n- Downward Dog - 3 minutes")).toEqual(["Child's Pose", "Cat-Cow", "Downward Dog"]);
    expect(parseSequence("Mountain, Forward Fold → Halfway Lift")).toEqual(["Mountain", "Forward Fold", "Halfway Lift"]);
  });
});

describe("practiceMinutes", () => {
  it("counts the real time spent, up to 15 minutes for a cue and 30 for a sequence", () => {
    const now = Date.parse("2027-01-15T12:00:00Z");
    expect(practiceMinutes("cue", now - 6 * 60000, now)).toBe(6);
    expect(practiceMinutes("cue", now - 60 * 60000, now)).toBe(15);
    expect(practiceMinutes("sequence", now - 60 * 60000, now)).toBe(30);
    expect(practiceMinutes("cue", now - 5000, now)).toBe(1);
  });
  it("doesn't count questions or creative ideas", () => {
    expect(practiceMinutes("ask", 1, 2)).toBeNull();
    expect(practiceMinutes("creative", 1, 2)).toBeNull();
  });
});

describe("buildMessages", () => {
  it("coaches at the trainee's depth and style", () => {
    const [system, user] = buildMessages({ mode: "cue", style: "Yin", classLevel: "beginner", depth: "300", pose: "Dragon (Yin)", text: "Step forward." });
    expect(system.content).toContain("300-hour");
    expect(system.content).toContain("meridians");
    expect(system.content).toContain("Yin:");
    expect(user.content).toContain("Dragon (Yin)");
    expect(user.content).toContain('"adjustment"');
  });
  it("keeps 200HR coaching foundational", () => {
    const [system, user] = buildMessages({ mode: "cue", style: "Hatha", classLevel: "all", depth: "200", text: "Inhale, rise." });
    expect(system.content).toContain("200-hour");
    expect(user.content).not.toContain('"adjustment"');
  });
});

describe("parseCoachReply", () => {
  const reply = `Here you go:
{"scores":[{"key":"trauma_informed","score":4,"note":"Mostly invitational."},{"key":"alignment","score":7,"note":"Clear."},{"key":"breath","score":3,"note":"Add exhale."},{"key":"made_up","score":5}],
 "strengths":["Grounded the feet first"],"improvements":["Link the twist to an exhale"],
 "rewrites":[{"original":"you must","better":"you might"}],"example_cue":"Inhale..."}`;
  it("keeps known criteria, clamps scores, and works out the overall itself", () => {
    const r = parseCoachReply(reply, { mode: "cue", depth: "200", style: "Hatha" })!;
    expect(r.scores!.map((s) => [s.key, s.score])).toEqual([
      ["trauma_informed", 4],
      ["alignment", 5],
      ["breath", 3],
      ["body", null],
      ["clarity", null],
      ["style_fit", null],
      ["theme", null],
    ]);
    expect(r.overall).toBe(80);
    expect(r.rewrites).toEqual([{ original: "you must", better: "you might" }]);
  });
  it("reads sequence transitions", () => {
    const r = parseCoachReply(
      '{"scores":[{"key":"flow","score":3}],"transitions":[{"from":"Plank","to":"Pigeon","verdict":"rough","why":"big jump","try":"Down Dog, step through"},{"from":"A","to":"B","verdict":"smooth"}]}',
      { mode: "sequence", depth: "200", style: "Vinyasa" },
    )!;
    expect(r.transitions![0]).toMatchObject({ verdict: "rough", try: "Down Dog, step through" });
    expect(r.transitions![1].why).toBeUndefined();
  });
  it("gives up on replies it can't read", () => {
    expect(parseCoachReply("Sorry, I can't help.", { mode: "cue", depth: "200", style: "Hatha" })).toBeNull();
    expect(parseCoachReply('{"answer":""}', { mode: "ask", depth: "200", style: "Hatha" })).toBeNull();
    expect(parseCoachReply('{"answer":"Try grounding first."}', { mode: "ask", depth: "200", style: "Hatha" })).toEqual({ answer: "Try grounding first.", example_cue: "" });
  });
});

describe("startOfEasternDay", () => {
  it("resets the daily limit at midnight in New York", () => {
    expect(startOfEasternDay(new Date("2027-01-16T03:00:00Z")).toISOString()).toBe("2027-01-15T05:00:00.000Z");
    expect(startOfEasternDay(new Date("2027-07-16T12:00:00Z")).toISOString()).toBe("2027-07-16T04:00:00.000Z");
  });
});

describe("themes, Sanskrit, pacing and Dharma talks", () => {
  it("scores the theme on every spoken practice, Sanskrit at 300 hours only, and a challenge when there is one", () => {
    expect(criteriaFor("sequence", "300", "Vinyasa").map((c) => c.key)).toEqual(expect.arrayContaining(["theme", "sanskrit"]));
    expect(criteriaFor("sequence", "200", "Vinyasa").map((c) => c.key)).not.toContain("sanskrit");
    expect(criteriaFor("cue", "200", "Hatha").map((c) => c.key)).not.toContain("sanskrit");
    expect(criteriaFor("cue", "200", "Hatha", { challenge: true }).map((c) => c.key)).toContain("challenge");
  });
  it("judges a taught class on pacing and space for breath", () => {
    expect(criteriaFor("class", "200", "Vinyasa").map((c) => c.key)).toEqual(expect.arrayContaining(["pacing", "space", "flow", "trauma_informed"]));
  });
  it("judges a Dharma talk on its message, inclusiveness and sources", () => {
    expect(criteriaFor("dharma", "200", "Hatha").map((c) => c.key)).toEqual(["message", "connection", "inclusive", "voice", "accuracy", "pacing"]);
    expect(criteriaFor("dharma", "300", "Hatha").map((c) => c.key)).toContain("sanskrit");
  });
  it("works out words a minute from the time spoken", () => {
    expect(speakingStats("one two three four five six", 12)).toEqual({ words: 6, seconds: 12, wpm: 30 });
    expect(speakingStats("typed it", null)).toEqual({ words: 2, seconds: null, wpm: null });
  });
  it("tells the coach the pace, the theme and the challenge", () => {
    const [, user] = buildMessages({
      mode: "class",
      style: "Vinyasa",
      classLevel: "all",
      depth: "200",
      text: Array(240).fill("breathe").join(" "),
      seconds: 120,
      theme: "Steadiness",
      challenge: { title: "Slow it down", prompt: "Hold each pose for five breaths." },
    });
    expect(user.content).toContain("about 120 words a minute");
    expect(user.content).toContain("Steadiness");
    expect(user.content).toContain("Hold each pose for five breaths.");
  });
  it("caps class time at an hour and a Dharma talk at 15 minutes", () => {
    const now = Date.parse("2027-01-15T12:00:00Z");
    expect(practiceMinutes("class", now - 90 * 60000, now)).toBe(60);
    expect(practiceMinutes("dharma", now - 90 * 60000, now)).toBe(15);
  });
  it("reads pacing, Sanskrit and a tightened talk", () => {
    const c = parseCoachReply(
      '{"scores":[{"key":"pacing","score":3}],"pacing":{"verdict":"rushed","notes":["Pause after each exhale"]},"sanskrit_used":[{"term":"Tadasana","ok":true,"note":"Mountain"}]}',
      { mode: "class", depth: "300", style: "Vinyasa" },
    )!;
    expect(c.pacing).toEqual({ verdict: "rushed", notes: ["Pause after each exhale"] });
    expect(c.sanskrit_used).toEqual([{ term: "Tadasana", ok: true, note: "Mountain" }]);
    const d = parseCoachReply('{"scores":[{"key":"message","score":4}],"threads":["Open with it"],"tightened":"Shorter talk."}', {
      mode: "dharma",
      depth: "200",
      style: "Hatha",
    })!;
    expect(d.tightened).toBe("Shorter talk.");
    expect(d.threads).toEqual(["Open with it"]);
  });
});

describe("Sanskrit coaching", () => {
  it("is asked for at 300 hours and left out at 200", () => {
    const at300 = buildMessages({ mode: "cue", style: "Hatha", classLevel: "all", depth: "300", text: "Tadasana." })[1].content;
    const at200 = buildMessages({ mode: "cue", style: "Hatha", classLevel: "all", depth: "200", text: "Tadasana." })[1].content;
    expect(at300).toContain('"sanskrit_used"');
    expect(at200).not.toContain('"sanskrit_used"');
    expect(at200).toContain("Don't comment on Sanskrit");
  });
  it("ignores Sanskrit notes in a 200-hour reply", () => {
    const r = parseCoachReply('{"scores":[{"key":"alignment","score":4}],"sanskrit_used":[{"term":"Tadasana"}]}', { mode: "cue", depth: "200", style: "Hatha" })!;
    expect(r.sanskrit_used).toEqual([]);
  });
});

describe("isMode and MODE_INFO", () => {
  it("knows each kind of practice, and nothing else", () => {
    expect(isMode("dharma")).toBe(true);
    expect(isMode("nope")).toBe(false);
    expect(isMode(undefined)).toBe(false);
    expect(MODES.every((m) => Boolean(MODE_INFO[m.value].title))).toBe(true);
  });
});

describe("coachAccess", () => {
  it("gives trainees, Cue Coach and Teacher members 10 a day, staff 50, everyone else 2 free practices", () => {
    expect(coachAccess({ role: "student", level: "trainee" }, false)).toEqual({ kind: "daily", limit: 10 });
    expect(coachAccess({ role: "student", level: "member" }, true)).toEqual({ kind: "daily", limit: 10 });
    expect(coachAccess({ role: "student", level: "alumni" }, true)).toEqual({ kind: "daily", limit: 10 });
    expect(coachAccess({ role: "admin", level: "free" }, false)).toEqual({ kind: "daily", limit: 50 });
    expect(coachAccess({ role: "member", level: "free" }, true)).toEqual({ kind: "daily", limit: 10 });
    expect(coachAccess({ role: "student", level: "member" }, false)).toEqual({ kind: "trial", limit: 2 });
    expect(coachAccess({ role: "student", level: "alumni" }, false)).toEqual({ kind: "trial", limit: 2 });
    expect(coachAccess({ role: "member", level: "free" }, false)).toEqual({ kind: "trial", limit: 2 });
  });
});
