import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { submitQuiz } from "@/app/app/training/actions";

const LESSON = "66666666-6666-4666-8666-666666666666";

describe("submitQuiz", () => {
  it("sends the answers for grading and returns the result", async () => {
    const f = useFake({
      user: { id: "u1" },
      rpc: { submit_quiz: () => ({ score: 4, total: 5, passed: true, wrong: ["q3"] }) },
    });
    expect(await submitQuiz(LESSON, [0, 1, 0, 2, 1])).toEqual({ ok: true, score: 4, total: 5, passed: true, wrong: ["q3"] });
    expect(f.calls.rpc[0]).toEqual({ fn: "submit_quiz", args: { p_lesson: LESSON, p_answers: [0, 1, 0, 2, 1] } });
  });

  it("asks for every question to be answered first", async () => {
    const f = useFake({ user: { id: "u1" } });
    expect(await submitQuiz(LESSON, [0, -1, 2])).toEqual({ ok: false, error: "Answer every question, then check your answers." });
    expect(f.calls.rpc).toHaveLength(0);
  });
});
