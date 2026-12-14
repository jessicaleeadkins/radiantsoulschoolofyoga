import { describe, it, expect, vi } from "vitest";
import { enrollStudent } from "@/lib/enroll";

const COHORTS = [
  { id: "co200", program: "200HR" },
  { id: "co300", program: "300HR" },
];
const PEOPLE: Record<string, { id: string; level: string; modules_paused: boolean }> = {
  s1: { id: "s1", level: "free", modules_paused: false },
  s2: { id: "s2", level: "alumni", modules_paused: false },
};

function mockClient() {
  const updates: Record<string, unknown>[] = [];
  const update = vi.fn();
  const client = {
    from: (table: string) => ({
      select: () => ({
        eq: (_c: string, v: string) => ({
          maybeSingle: async () => ({
            data: table === "cohorts" ? (COHORTS.find((c) => c.id === v) ?? null) : (PEOPLE[v] ?? null),
            error: null,
          }),
        }),
      }),
      update: (values: Record<string, unknown>) => {
        update(values);
        updates.push(values);
        return { eq: async () => ({ error: null }) };
      },
    }),
  };
  return { client, update, updates };
}

const teacher = { id: "t1", role: "teacher" as const };

describe("enrollStudent", () => {
  it("sets program, cohort and trainee level in one step", async () => {
    const { client, updates } = mockClient();
    const r = await enrollStudent(client as never, teacher, { userId: "s1", program: "200HR", cohortId: "co200" });
    expect(r).toEqual({ ok: true });
    expect(updates).toEqual([{ program: "200HR", cohort_id: "co200", level: "trainee" }]);
  });

  it("a 200HR graduate moving to the 300HR becomes a 300HR trainee", async () => {
    const { client, updates } = mockClient();
    const r = await enrollStudent(client as never, { id: "a1", role: "admin" }, { userId: "s2", program: "300HR", cohortId: "co300" });
    expect(r).toEqual({ ok: true });
    expect(updates).toEqual([{ program: "300HR", cohort_id: "co300", level: "trainee" }]);
  });

  it('a student calling it gets "Only teachers can do that."', async () => {
    const { client, update } = mockClient();
    const r = await enrollStudent(client as never, { id: "s1", role: "student" }, { userId: "s1", program: "200HR", cohortId: "co200" });
    expect(r).toEqual({ ok: false, error: "Only teachers can do that." });
    expect(update).toHaveBeenCalledTimes(0);
  });

  it('requires a cohort: "Pick a cohort first."', async () => {
    const { client, update } = mockClient();
    const r = await enrollStudent(client as never, teacher, { userId: "s1", program: "200HR", cohortId: "" });
    expect(r).toEqual({ ok: false, error: "Pick a cohort first." });
    expect(update).toHaveBeenCalledTimes(0);
  });

  it("rejects a cohort from the other program", async () => {
    const { client, update } = mockClient();
    const r = await enrollStudent(client as never, teacher, { userId: "s1", program: "200HR", cohortId: "co300" });
    expect(r).toEqual({ ok: false, error: "That cohort is for a different program." });
    expect(update).toHaveBeenCalledTimes(0);
  });

  it("rejects an unknown program", async () => {
    const { client, update } = mockClient();
    const r = await enrollStudent(client as never, teacher, { userId: "s1", program: "500HR" as never, cohortId: "co200" });
    expect(r.ok).toBe(false);
    expect(update).toHaveBeenCalledTimes(0);
  });
});
