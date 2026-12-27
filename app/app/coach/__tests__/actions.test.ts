import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
vi.mock("next/headers", () => ({ headers: async () => new Map([["x-vercel-oidc-token", "oidc-token"]]) }));
import { useFake } from "@/test/mockServer";
import { addCoachNote, runCoach } from "@/app/app/coach/actions";

const GOOD = JSON.stringify({
  scores: [
    { key: "trauma_informed", score: 4, note: "Invitational." },
    { key: "alignment", score: 4, note: "Grounded." },
    { key: "breath", score: 3, note: "Add the exhale." },
    { key: "body", score: 4, note: "Nice sensation cue." },
    { key: "clarity", score: 5, note: "Clear." },
    { key: "style_fit", score: 4, note: "Hatha pace." },
  ],
  strengths: ["Feet first"],
  improvements: ["Link the fold to an exhale"],
  rewrites: [],
  example_cue: "Inhale...",
});

function reply(content: string, status = 200) {
  return { ok: status < 400, status, json: async () => (status < 400 ? { choices: [{ message: { content } }], usage: { total_tokens: 900 } } : { error: { type: content } }) };
}

let fetchMock: ReturnType<typeof vi.fn>;
function setup(opts: { role?: string; level?: string; program?: string | null; sections?: string[]; used?: number; plan?: string } = {}) {
  fetchMock = vi.fn(async () => reply(GOOD));
  vi.stubGlobal("fetch", fetchMock);
  const today = new Date().toISOString();
  return useFake({
    user: { id: "me" },
    tables: {
      profiles: [{ id: "me", role: opts.role ?? "student", level: opts.level ?? "trainee", program: opts.program === undefined ? "200HR" : opts.program }],
      coach_sessions: Array.from({ length: opts.used ?? 0 }, (_, i) => ({ id: `s${i}`, user_id: "me", status: "done", created_at: today })),
      ya_categories: [{ id: "pe-200", program: "200HR", name: "Professional Essentials" }],
      coach_challenges: [
        { id: "ch1", title: "Warrior II with Sanskrit", prompt: "Use one Sanskrit term.", mode: "cue", style: "Vinyasa", class_level: "beginner", pose: "Warrior II (Virabhadrasana II)", theme: null },
      ],
      practice_logs: [],
      memberships: opts.plan ? [{ user_id: "me", plan: opts.plan, status: "active" }] : [],
    },
    rpc: { my_sections: () => opts.sections ?? ["training", "coach"] },
  });
}

const CUE = { mode: "cue", style: "Hatha", classLevel: "beginner", pose: "Mountain Pose (Tadasana)", text: "You might ground through your feet.", startedAt: Date.now() - 6 * 60000 };

describe("runCoach", () => {
  it("scores a cue, saves the scorecard, and logs the practice as pending hours", async () => {
    const f = setup();
    const r = await runCoach(CUE);
    expect(r).toMatchObject({ ok: true, remaining: 9, loggedMinutes: 6 });
    if (r.ok) expect(r.result.overall).toBe(80);
    const started = f.calls.insert.find((c) => c.table === "coach_sessions")!.row;
    expect(started).toMatchObject({ mode: "cue", depth: "200", style: "Hatha", class_level: "beginner" });
    expect(f.calls.update.find((c) => c.table === "coach_sessions")!.values).toMatchObject({ status: "done", score: 80, minutes: 6 });
    const log = f.calls.insert.find((c) => c.table === "practice_logs")!.row;
    expect(log).toMatchObject({ kind: "teaching", minutes: 6, program: "200HR", category_id: "pe-200" });
    expect(String(log.note)).toContain("score 80");
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.model).toBe("anthropic/claude-sonnet-5.5");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer oidc-token");
  });
  it("gives the coach room for a long 300-hour scorecard", async () => {
    setup({ program: "300HR" });
    await runCoach(CUE);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).max_tokens).toBe(5000);
    await runCoach({ ...CUE, mode: "dharma", theme: "Steadiness", text: "Today we explore steadiness." });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).max_tokens).toBe(7000);
  });
  it("asks once more when an answer comes back cut off", async () => {
    setup();
    fetchMock
      .mockImplementationOnce(async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: GOOD.slice(0, 120) }, finish_reason: "length" }] }) }))
      .mockImplementationOnce(async () => reply(GOOD));
    expect(await runCoach(CUE)).toMatchObject({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("coaches 300HR trainees at the advanced level", async () => {
    const f = setup({ program: "300HR" });
    fetchMock.mockImplementation(async () => reply(GOOD));
    await runCoach(CUE);
    expect(f.calls.insert[0].row).toMatchObject({ depth: "300" });
  });
  it("doesn't log hours for a question", async () => {
    const f = setup();
    fetchMock.mockImplementation(async () => reply(JSON.stringify({ answer: "Start from the feet.", example_cue: "" })));
    const r = await runCoach({ ...CUE, mode: "ask", text: "How do I cue Tadasana?" });
    expect(r).toMatchObject({ ok: true, loggedMinutes: null });
    expect(f.calls.insert.some((c) => c.table === "practice_logs")).toBe(false);
  });
  it("gives everyone 2 free practices, then points to Cue Coach", async () => {
    setup({ role: "member", level: "free", program: null, used: 1 });
    expect(await runCoach(CUE)).toMatchObject({ ok: true, remaining: 0 });
    setup({ role: "member", level: "member", program: null, used: 2 });
    expect(await runCoach(CUE)).toEqual({
      ok: false,
      error: "You've used your 2 free practices. Join Cue Coach for up to 10 practices a day.",
      remaining: 0,
    });
  });
  it("gives Cue Coach subscribers 10 practices a day", async () => {
    setup({ role: "member", level: "free", program: null, used: 5, plan: "coach" });
    expect(await runCoach(CUE)).toMatchObject({ ok: true, remaining: 4 });
  });
  it("stops at 10 practices a day", async () => {
    setup({ used: 10 });
    expect(await runCoach(CUE)).toEqual({ ok: false, error: "You've used all 10 practices for today. They refresh at midnight.", remaining: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("follows the roles' sections", async () => {
    setup({ level: "member", sections: ["classes"] });
    expect(await runCoach(CUE)).toEqual({ ok: false, error: "The Cue Coach isn't part of your account right now." });
  });
  it("lets teachers choose the level and doesn't log their hours", async () => {
    const f = setup({ role: "teacher", level: "free", program: null, sections: [] });
    await runCoach({ ...CUE, depth: "300" });
    expect(f.calls.insert[0].row).toMatchObject({ depth: "300" });
    expect(f.calls.insert.some((c) => c.table === "practice_logs")).toBe(false);
  });
  it("tries again once when the reply can't be read, then explains", async () => {
    const f = setup();
    fetchMock.mockImplementation(async () => reply("Sorry, no JSON here."));
    expect(await runCoach(CUE)).toMatchObject({ ok: false, error: "The coach's answer didn't come through clearly. Please try again." });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(f.calls.update[0].values).toEqual({ status: "failed" });
  });
  it("says plainly when the school is out of AI credits", async () => {
    setup();
    fetchMock.mockImplementation(async () => reply("insufficient_funds", 402));
    expect(await runCoach(CUE)).toMatchObject({ ok: false, error: "The coach is paused while the school tops up its AI credits. Please try again later." });
  });
  it("needs something to coach", async () => {
    setup();
    expect(await runCoach({ ...CUE, text: "  " })).toEqual({ ok: false, error: "Say or type something first." });
    expect(await runCoach({ ...CUE, style: "Disco" })).toEqual({ ok: false, error: "Please choose a style of yoga." });
  });
});

describe("classes, Dharma talks and challenges", () => {
  it("saves the speaking time and theme, and adds words a minute to the pacing", async () => {
    const f = setup();
    fetchMock.mockImplementation(async () =>
      reply(JSON.stringify({ scores: [{ key: "pacing", score: 3 }], pacing: { verdict: "rushed", notes: ["Pause more"] } })),
    );
    const r = await runCoach({ ...CUE, mode: "class", text: Array(300).fill("breathe").join(" "), seconds: 120, theme: "Steadiness" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.result.pacing).toMatchObject({ verdict: "rushed", wpm: 150, seconds: 120 });
    expect(f.calls.insert[0].row).toMatchObject({ mode: "class", theme: "Steadiness", seconds: 120 });
  });
  it("logs a Dharma talk toward hours", async () => {
    const f = setup();
    fetchMock.mockImplementation(async () => reply(JSON.stringify({ scores: [{ key: "message", score: 4 }], tightened: "..." })));
    await runCoach({ ...CUE, mode: "dharma", text: "Today, an invitation to steadiness." });
    expect(String(f.calls.insert.find((c) => c.table === "practice_logs")!.row.note)).toContain("Dharma talk");
  });
  it("takes a challenge's pose, style and level", async () => {
    const f = setup();
    await runCoach({ ...CUE, challengeId: "ch1" });
    expect(f.calls.insert[0].row).toMatchObject({ challenge_id: "ch1", style: "Vinyasa", class_level: "beginner", pose: "Warrior II (Virabhadrasana II)" });
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.messages[1].content).toContain("Use one Sanskrit term.");
  });
  it("won't answer a challenge it can't find", async () => {
    setup();
    expect(await runCoach({ ...CUE, challengeId: "nope" })).toEqual({ ok: false, error: "We couldn't find that challenge." });
  });
});

describe("addCoachNote", () => {
  it("lets teachers leave a note", async () => {
    const f = setup({ role: "teacher" });
    expect(await addCoachNote("s1", " Lovely grounding. ")).toEqual({ ok: true });
    expect(f.calls.update[0].values).toMatchObject({ teacher_note: "Lovely grounding.", teacher_note_by: "me" });
  });
  it("is for teachers", async () => {
    setup();
    expect(await addCoachNote("s1", "Hi")).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});
