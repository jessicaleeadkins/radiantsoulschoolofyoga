import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
const sendPasswordResetEmail = vi.hoisted(() => vi.fn());
vi.mock("@/lib/magicLink", () => ({ sendMagicLink: vi.fn(), sendPasswordResetEmail }));
import { useFake } from "@/test/mockServer";
import { sendPasswordResetFor, setAccountActive, setTemporaryPassword } from "@/app/teach/users/actions";

const ANA = "11111111-1111-4111-8111-111111111111";

function setup(myRole: "admin" | "teacher", rpc: Record<string, (args: Record<string, unknown>) => unknown> = {}) {
  return useFake({
    user: { id: "me" },
    tables: { profiles: [{ id: "me", role: myRole }, { id: ANA, role: "student", email: "ana@example.com" }] },
    rpc,
  });
}

describe("setAccountActive", () => {
  it("turns an account off", async () => {
    const f = setup("admin");
    expect(await setAccountActive(ANA, false)).toEqual({ ok: true });
    expect(f.calls.rpc).toEqual([{ fn: "set_account_active", args: { p_user: ANA, p_active: false } }]);
  });
  it("turns it back on", async () => {
    const f = setup("admin");
    expect(await setAccountActive(ANA, true)).toEqual({ ok: true });
    expect(f.calls.rpc[0].args).toEqual({ p_user: ANA, p_active: true });
  });
  it("won't turn off your own account", async () => {
    const f = setup("admin");
    expect(await setAccountActive("me", false)).toEqual({ ok: false, error: "You can't turn off your own account." });
    expect(f.calls.rpc.length).toBe(0);
  });
  it("is for admins only", async () => {
    setup("teacher");
    expect(await setAccountActive(ANA, false)).toEqual({ ok: false, error: "Only admins can do that." });
  });
});

describe("sendPasswordResetFor", () => {
  beforeEach(() => {
    sendPasswordResetEmail.mockReset();
    sendPasswordResetEmail.mockResolvedValue({ ok: true });
  });
  it("emails the person a link to choose a new password", async () => {
    setup("admin");
    expect(await sendPasswordResetFor(ANA)).toEqual({ ok: true });
    expect(sendPasswordResetEmail).toHaveBeenCalledWith("ana@example.com");
  });
  it("is for admins only", async () => {
    setup("teacher");
    expect(await sendPasswordResetFor(ANA)).toEqual({ ok: false, error: "Only admins can do that." });
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });
});

describe("setTemporaryPassword", () => {
  it("sets a temporary password", async () => {
    const f = setup("admin");
    expect(await setTemporaryPassword(ANA, "temporary-lotus-1")).toEqual({ ok: true });
    expect(f.calls.rpc).toEqual([{ fn: "admin_set_password", args: { p_user: ANA, p_password: "temporary-lotus-1" } }]);
  });
  it("asks for at least 8 characters", async () => {
    const f = setup("admin");
    expect(await setTemporaryPassword(ANA, "short")).toEqual({ ok: false, error: "Please use at least 8 characters." });
    expect(f.calls.rpc.length).toBe(0);
  });
});
