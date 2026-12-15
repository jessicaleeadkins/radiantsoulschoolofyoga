import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
const sendMagicLink = vi.hoisted(() => vi.fn());
vi.mock("@/lib/magicLink", () => ({ sendMagicLink }));
import { useFake } from "@/test/mockServer";
import { requestAccessName, sendSignInLink } from "@/app/login/actions";

function form(email: string) {
  const fd = new FormData();
  fd.set("email", email);
  return fd;
}

describe("sendSignInLink", () => {
  beforeEach(() => {
    sendMagicLink.mockReset();
    sendMagicLink.mockResolvedValue({ ok: true });
  });

  it("emails a link to an approved address", async () => {
    useFake({ user: null, rpc: { sign_in_gate: () => "ok" } });
    expect(await sendSignInLink(form("Ana@Example.com"))).toEqual({ ok: true, pending: false });
    expect(sendMagicLink).toHaveBeenCalledWith("ana@example.com");
  });

  it("records a request for an unknown address and sends nothing", async () => {
    const f = useFake({ user: null, rpc: { sign_in_gate: () => "pending" } });
    expect(await sendSignInLink(form("new@example.com"))).toEqual({ ok: true, pending: true });
    expect(f.calls.rpc[0]).toEqual({ fn: "sign_in_gate", args: { p_email: "new@example.com" } });
    expect(sendMagicLink).not.toHaveBeenCalled();
  });

  it("rejects a bad address before asking anything", async () => {
    const f = useFake({ user: null });
    expect(await sendSignInLink(form("nope"))).toEqual({ ok: false, error: "Please enter a valid email." });
    expect(f.calls.rpc).toHaveLength(0);
  });
});

describe("requestAccessName", () => {
  it("adds a name to a request", async () => {
    const f = useFake({ user: null, rpc: { sign_in_gate: () => "pending" } });
    expect(await requestAccessName("new@example.com", " Nia New ")).toEqual({ ok: true });
    expect(f.calls.rpc[0]).toEqual({ fn: "sign_in_gate", args: { p_email: "new@example.com", p_name: "Nia New" } });
  });
});
