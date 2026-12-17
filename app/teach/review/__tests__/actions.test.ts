import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { reviewSubmission } from "@/app/teach/review/actions";

const SUB = "55555555-5555-4555-8555-555555555555";
const setup = (role: "teacher" | "student") =>
  useFake({ user: { id: "me" }, tables: { profiles: [{ id: "me", role }], submissions: [{ id: SUB, status: "submitted" }] } });

describe("reviewSubmission", () => {
  it("passes a submission with optional feedback", async () => {
    const f = setup("teacher");
    expect(await reviewSubmission(SUB, "passed", "  Beautiful work ")).toEqual({ ok: true });
    expect(f.calls.update[0].values).toMatchObject({ status: "passed", feedback: "Beautiful work", reviewed_by: "me" });
    expect(typeof f.calls.update[0].values.reviewed_at).toBe("string");
  });

  it('asking for a revision needs a note: "Add a note so they know what to change."', async () => {
    const f = setup("teacher");
    expect(await reviewSubmission(SUB, "needs_revision", " ")).toEqual({
      ok: false,
      error: "Add a note so they know what to change.",
    });
    expect(f.calls.update).toHaveLength(0);
  });

  it("keeps notes on single answers of a guided reflection, and those alone can ask for a revision", async () => {
    const f = setup("teacher");
    expect(await reviewSubmission(SUB, "needs_revision", "", { p1: "  Say more about how it felt. ", p2: " " })).toEqual({ ok: true });
    expect(f.calls.update[0].values).toMatchObject({
      status: "needs_revision",
      feedback: null,
      answer_feedback: { p1: "Say more about how it felt." },
    });
  });

  it('a student gets "Only teachers can do that."', async () => {
    setup("student");
    expect(await reviewSubmission(SUB, "passed", "")).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});
