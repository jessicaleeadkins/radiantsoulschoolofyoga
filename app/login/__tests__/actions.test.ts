import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
const sendMagicLink = vi.hoisted(() => vi.fn());
const sendPasswordResetEmail = vi.hoisted(() => vi.fn());
vi.mock("@/lib/magicLink", () => ({ sendMagicLink, sendPasswordResetEmail }));
import { useFake } from "@/test/mockServer";
import { requestAccessName, resetPassword, sendSignInLink, signInWithPassword } from "@/app/login/actions";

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

describe("signInWithPassword", () => {
  function pw(email: string, password: string) {
    const fd = new FormData();
    fd.set("email", email);
    fd.set("password", password);
    return fd;
  }

  it("signs in with an email and password", async () => {
    const f = useFake({ user: null });
    expect(await signInWithPassword(pw("Ana@Example.com", "lotus-pose-9"))).toEqual({ ok: true });
    expect(f.calls.auth[0]).toEqual({ fn: "signInWithPassword", args: { email: "ana@example.com", password: "lotus-pose-9" } });
  });

  it("says when they don't match, and offers the emailed link", async () => {
    useFake({ user: null, auth: { signInWithPassword: () => ({ message: "Invalid login credentials", code: "invalid_credentials" }) } });
    expect(await signInWithPassword(pw("ana@example.com", "nope-nope"))).toEqual({
      ok: false,
      error: "That email and password don't match. Try again, or email yourself a sign-in link.",
    });
  });

  it("asks for the password", async () => {
    useFake({ user: null });
    expect(await signInWithPassword(pw("ana@example.com", ""))).toEqual({ ok: false, error: "Please enter your password." });
  });
});

describe("resetPassword", () => {
  beforeEach(() => {
    sendPasswordResetEmail.mockReset();
    sendPasswordResetEmail.mockResolvedValue({ ok: true });
  });
  it("sends a reset link", async () => {
    expect(await resetPassword(" Ana@Example.com ")).toEqual({ ok: true });
    expect(sendPasswordResetEmail).toHaveBeenCalledWith("ana@example.com");
  });
  it("checks the email first", async () => {
    expect(await resetPassword("nope")).toEqual({ ok: false, error: "Please enter a valid email." });
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });
});

describe("turned-off accounts", () => {
  it("says so instead of sending a link", async () => {
    useFake({ user: null, rpc: { sign_in_gate: () => "off" } });
    sendMagicLink.mockReset();
    expect(await sendSignInLink(form("ana@example.com"))).toEqual({
      ok: false,
      error: "This account is turned off. If you think that's a mistake, please contact the school.",
    });
    expect(sendMagicLink).not.toHaveBeenCalled();
  });
});
