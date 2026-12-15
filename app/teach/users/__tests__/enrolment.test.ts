import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
vi.mock("@/lib/magicLink", () => ({ sendMagicLink: vi.fn(), sendPasswordResetEmail: vi.fn() }));
import { useFake } from "@/test/mockServer";
import { decideEnrolment } from "@/app/teach/users/actions";

const E = "11111111-1111-4111-8111-111111111111";

function setup(role: "admin" | "teacher", status = "requested") {
  return useFake({
    user: { id: "me" },
    tables: { profiles: [{ id: "me", role }], enrolments: [{ id: E, status }] },
  });
}

describe("decideEnrolment", () => {
  it("approves a request so they can pay", async () => {
    const f = setup("admin");
    expect(await decideEnrolment(E, "approved")).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "enrolments", values: { status: "approved", decided_by: "me" } });
  });
  it("declines one", async () => {
    const f = setup("admin");
    expect(await decideEnrolment(E, "declined")).toEqual({ ok: true });
    expect(f.tables.enrolments[0].status).toBe("declined");
  });
  it("leaves paid enrolments alone", async () => {
    setup("admin", "enrolled");
    expect(await decideEnrolment(E, "declined")).toEqual({ ok: false, error: "They've already paid, so this one is settled." });
  });
  it("is for admins", async () => {
    setup("teacher");
    expect(await decideEnrolment(E, "approved")).toEqual({ ok: false, error: "Only admins can do that." });
  });
});
