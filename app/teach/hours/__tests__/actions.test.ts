import { describe, it, expect, vi } from "vitest";
import { reviewPracticeLog } from "@/lib/review";

const LOG = { id: "log1", program: "200HR" };
const CATS = [
  { id: "cat200", program: "200HR" },
  { id: "cat300", program: "300HR" },
];

function mockClient() {
  const update = vi.fn();
  const updates: Record<string, unknown>[] = [];
  const client = {
    from: (table: string) => ({
      select: () => ({
        eq: (_c: string, v: string) => ({
          maybeSingle: async () => ({
            data: table === "practice_logs" ? (v === LOG.id ? LOG : null) : (CATS.find((c) => c.id === v) ?? null),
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

describe("reviewLog", () => {
  it('approving requires a category: returns "Pick a category first."', async () => {
    const { client, update } = mockClient();
    const r = await reviewPracticeLog(client as never, teacher, { logId: "log1", decision: "approved", categoryId: null, contact: false });
    expect(r).toEqual({ ok: false, error: "Pick a category first." });
    expect(update).toHaveBeenCalledTimes(0);
  });

  it("approving sets status, category, contact and reviewed_by", async () => {
    const { client, updates } = mockClient();
    const r = await reviewPracticeLog(client as never, teacher, { logId: "log1", decision: "approved", categoryId: "cat200", contact: true });
    expect(r).toEqual({ ok: true });
    expect(updates).toEqual([{ status: "approved", category_id: "cat200", contact: true, reviewed_by: "t1" }]);
  });

  it('a student calling reviewLog gets "Only teachers can do that."', async () => {
    const { client, update } = mockClient();
    const r = await reviewPracticeLog(client as never, { id: "s1", role: "student" }, { logId: "log1", decision: "approved", categoryId: "cat200", contact: false });
    expect(r).toEqual({ ok: false, error: "Only teachers can do that." });
    expect(update).toHaveBeenCalledTimes(0);
  });

  it("rejects a category from the other program", async () => {
    const { client, update } = mockClient();
    const r = await reviewPracticeLog(client as never, teacher, { logId: "log1", decision: "approved", categoryId: "cat300", contact: false });
    expect(r.ok).toBe(false);
    expect(update).toHaveBeenCalledTimes(0);
  });

  it("not counted records rejected with no category or contact", async () => {
    const { client, updates } = mockClient();
    const r = await reviewPracticeLog(client as never, { id: "a1", role: "admin" }, { logId: "log1", decision: "rejected", categoryId: "cat200", contact: true });
    expect(r).toEqual({ ok: true });
    expect(updates).toEqual([{ status: "rejected", category_id: null, contact: false, reviewed_by: "a1" }]);
  });
});
