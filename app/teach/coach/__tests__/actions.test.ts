import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { createChallenge, setChallengePublished } from "@/app/teach/coach/actions";

const COHORT = "11111111-1111-4111-8111-111111111111";
function setup(role = "teacher") {
  return useFake({
    user: { id: "me" },
    tables: { profiles: [{ id: "me", role }], cohorts: [{ id: COHORT, program: "200HR", name: "Winter" }],
      trainings: [{ code: "200HR" }, { code: "300HR" }],
      coach_challenges: [],
    },
  });
}
const BASE = { title: "Warrior II", prompt: "Cue it with one Sanskrit term.", mode: "cue", style: "Hatha", classLevel: "beginner", audience: COHORT };

describe("createChallenge", () => {
  it("sets a challenge for a cohort", async () => {
    const f = setup();
    expect(await createChallenge({ ...BASE, pose: "Warrior II (Virabhadrasana II)", dueOn: "2027-01-31" })).toEqual({ ok: true });
    expect(f.calls.insert[0].row).toMatchObject({ cohort_id: COHORT, program: "200HR", mode: "cue", due_on: "2027-01-31", created_by: "me" });
  });
  it("or for everyone in a training", async () => {
    const f = setup();
    await createChallenge({ ...BASE, audience: "300HR", mode: "dharma" });
    expect(f.calls.insert[0].row).toMatchObject({ cohort_id: null, program: "300HR", mode: "dharma" });
  });
  it("needs a title, a prompt and a real audience", async () => {
    setup();
    expect(await createChallenge({ ...BASE, title: " " })).toEqual({ ok: false, error: "Please give the challenge a title." });
    expect(await createChallenge({ ...BASE, audience: "nobody" })).toEqual({ ok: false, error: "Please choose who the challenge is for." });
    expect(await createChallenge({ ...BASE, mode: "ask" })).toEqual({ ok: false, error: "Please choose what they'll practice." });
  });
  it("is for teachers", async () => {
    setup("student");
    expect(await createChallenge(BASE)).toEqual({ ok: false, error: "Only teachers can do that." });
    expect(await setChallengePublished("x", false)).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});
