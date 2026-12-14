import { vi } from "vitest";
import { fakeSupabase } from "@/test/fakeSupabase";

const fake = vi.hoisted(() => ({ current: null as null | { client: unknown } }));
vi.mock("@/lib/supabase/server", () => ({ createServerClient: async () => fake.current!.client }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { reviewLog } from "@/app/teach/hours/actions";

const LOG = "6f1c2c1e-1111-4a2b-9c3d-000000000001";
const CATEGORY = "6f1c2c1e-2222-4a2b-9c3d-000000000002";

function setup(role: "student" | "teacher" | "admin") {
  fake.current = fakeSupabase({
    user: { id: "me" },
    tables: {
      profiles: [{ id: "me", role }],
      practice_logs: [{ id: LOG, user_id: "ana", status: "pending", category_id: null, contact: false }],
    },
  });
  return fake.current as ReturnType<typeof fakeSupabase>;
}

describe("reviewLog", () => {
  it('approving requires a category: returns "Pick a category first."', async () => {
    const f = setup("teacher");
    expect(await reviewLog(LOG, "approved", null, false)).toEqual({ ok: false, error: "Pick a category first." });
    expect(f.calls.update).toHaveLength(0);
  });

  it("approving sets status, category, contact and reviewed_by", async () => {
    const f = setup("teacher");
    expect(await reviewLog(LOG, "approved", CATEGORY, true)).toEqual({ ok: true });
    expect(f.calls.update).toHaveLength(1);
    expect(f.calls.update[0].values).toEqual({
      status: "approved",
      category_id: CATEGORY,
      contact: true,
      reviewed_by: "me",
    });
    expect(f.calls.update[0].filters).toContainEqual(["id", LOG]);
  });

  it("marking not counted needs no category", async () => {
    const f = setup("admin");
    expect(await reviewLog(LOG, "rejected", null, false)).toEqual({ ok: true });
    expect(f.calls.update[0].values).toMatchObject({ status: "rejected", reviewed_by: "me" });
  });

  it('a student calling reviewLog gets "Only teachers can do that."', async () => {
    const f = setup("student");
    expect(await reviewLog(LOG, "approved", CATEGORY, false)).toEqual({
      ok: false,
      error: "Only teachers can do that.",
    });
    expect(f.calls.update).toHaveLength(0);
  });
});
