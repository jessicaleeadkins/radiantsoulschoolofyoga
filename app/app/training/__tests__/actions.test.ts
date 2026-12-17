import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { setLessonDone, submitAssignment } from "@/app/app/training/actions";

const LESSON = "66666666-6666-4666-8666-666666666666";
const ASSIGNMENT = "77777777-7777-4777-8777-777777777777";

describe("setLessonDone", () => {
  it("marks a lesson done and can undo it", async () => {
    const f = useFake({ user: { id: "u1" } });
    expect(await setLessonDone(LESSON, true)).toEqual({ ok: true });
    expect(f.calls.insert[0]).toEqual({ table: "lesson_progress", row: { user_id: "u1", lesson_id: LESSON } });
    expect(await setLessonDone(LESSON, false)).toEqual({ ok: true });
    expect(f.calls.delete[0].filters).toEqual([
      ["user_id", "u1"],
      ["lesson_id", LESSON],
    ]);
  });
});

describe("submitAssignment", () => {
  const input = () => ({ assignmentId: ASSIGNMENT, body: "My reflection", requestId: crypto.randomUUID() });

  it("saves a submission once even when tapped twice", async () => {
    const f = useFake({ user: { id: "u1" } });
    const i = input();
    expect(await submitAssignment(i)).toEqual({ ok: true });
    expect(await submitAssignment(i)).toEqual({ ok: true });
    expect(f.calls.insert).toHaveLength(1);
    expect(f.calls.insert[0].row).toMatchObject({ assignment_id: ASSIGNMENT, user_id: "u1", body: "My reflection", status: "submitted" });
  });

  it("asks for text when the box is empty", async () => {
    useFake({ user: { id: "u1" } });
    expect(await submitAssignment({ ...input(), body: "   " })).toEqual({ ok: false, error: "Write something before you send it." });
  });

  it("allows a new version after a teacher asks for a revision", async () => {
    const f = useFake({
      user: { id: "u1" },
      tables: { submissions: [{ assignment_id: ASSIGNMENT, user_id: "u1", status: "needs_revision", created_at: "2026-12-01T00:00:00Z", request_id: "old" }] },
    });
    expect(await submitAssignment(input())).toEqual({ ok: true });
    expect(f.calls.insert).toHaveLength(1);
  });

  it("will not resend work that is waiting for review or already passed", async () => {
    for (const status of ["submitted", "passed"]) {
      const f = useFake({
        user: { id: "u1" },
        tables: { submissions: [{ assignment_id: ASSIGNMENT, user_id: "u1", status, created_at: "2026-12-01T00:00:00Z", request_id: "old" }] },
      });
      const r = await submitAssignment(input());
      expect(r.ok).toBe(false);
      expect(f.calls.insert).toHaveLength(0);
    }
  });

  it("holds an essay to its minimum word count", async () => {
    const f = useFake({ user: { id: "u1" }, tables: { assignments: [{ id: ASSIGNMENT, min_words: 300, max_words: 500 }] } });
    expect(await submitAssignment({ ...input(), body: "Too short to count." })).toEqual({
      ok: false,
      error: "Please write at least 300 words. You have 4.",
    });
    expect(f.calls.insert).toHaveLength(0);
    expect(await submitAssignment({ ...input(), body: Array(300).fill("breath").join(" ") })).toEqual({ ok: true });
  });

  it("caps an essay at 3,000 words unless the teacher set a higher limit", async () => {
    useFake({ user: { id: "u1" }, tables: { assignments: [{ id: ASSIGNMENT, kind: "essay", min_words: 300, max_words: null }] } });
    expect(await submitAssignment({ ...input(), body: Array(3001).fill("breath").join(" ") })).toEqual({
      ok: false,
      error: "Please keep it to 3,000 words or fewer. You have 3,001.",
    });
    useFake({ user: { id: "u1" }, tables: { assignments: [{ id: ASSIGNMENT, kind: "essay", min_words: 300, max_words: 5000 }] } });
    expect(await submitAssignment({ ...input(), body: Array(3001).fill("breath").join(" ") })).toEqual({ ok: true });
  });
});

describe("submitAssignment: guided reflections", () => {
  const prompts = [
    { id: "p1", text: "What did you notice?", min_words: 3, max_words: 10 },
    { id: "p2", text: "What will you change?", min_words: 2, max_words: 2000 },
  ];
  const input = (answers: Record<string, string>) => ({ assignmentId: ASSIGNMENT, answers, requestId: crypto.randomUUID() });

  it("keeps each answer with its prompt, and the whole reflection in body", async () => {
    const f = useFake({ user: { id: "u1" }, tables: { assignments: [{ id: ASSIGNMENT, kind: "guided", prompts }] } });
    expect(await submitAssignment(input({ p1: "My breath felt short.", p2: "Slow down." }))).toEqual({ ok: true });
    expect(f.calls.insert[0].row).toMatchObject({
      answers: [
        { prompt_id: "p1", prompt: "What did you notice?", text: "My breath felt short." },
        { prompt_id: "p2", prompt: "What will you change?", text: "Slow down." },
      ],
      body: "What did you notice?\n\nMy breath felt short.\n\n———\n\nWhat will you change?\n\nSlow down.",
    });
  });

  it("names the prompt that is missing or outside its limits", async () => {
    const f = useFake({ user: { id: "u1" }, tables: { assignments: [{ id: ASSIGNMENT, kind: "guided", prompts }] } });
    expect(await submitAssignment(input({ p1: "My breath felt short." }))).toEqual({ ok: false, error: "Prompt 2 still needs an answer." });
    expect(await submitAssignment(input({ p1: "Short.", p2: "Slow down." }))).toEqual({
      ok: false,
      error: "Prompt 1 needs at least 3 words. It has 1.",
    });
    expect(await submitAssignment(input({ p1: Array(11).fill("breath").join(" "), p2: "Slow down." }))).toEqual({
      ok: false,
      error: "Prompt 1 can be up to 10 words. It has 11.",
    });
    expect(f.calls.insert).toHaveLength(0);
  });
});
