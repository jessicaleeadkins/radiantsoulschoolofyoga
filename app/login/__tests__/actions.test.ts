import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
const sendMagicLink = vi.hoisted(() => vi.fn());
const sendPasswordResetEmail = vi.hoisted(() => vi.fn());
vi.mock("@/lib/magicLink", () => ({ sendMagicLink, sendPasswordResetEmail }));
const cookieSet = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ cookies: async () => ({ set: cookieSet }) }));
const createUser = vi.hoisted(() => vi.fn());
const admin = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/lib/supabase/admin", () => ({ adminClient: () => admin.current }));
const looksLikeBot = vi.hoisted(() => vi.fn());
vi.mock("@/lib/bot-check", () => ({ looksLikeBot }));
import { useFake } from "@/test/mockServer";
import { registerAccount, requestAccessName, resetPassword, sendSignInLink, signInWithPassword } from "@/app/login/actions";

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

describe("registerAccount", () => {
  beforeEach(() => {
    sendMagicLink.mockReset();
    createUser.mockReset();
    createUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    looksLikeBot.mockReset();
    looksLikeBot.mockResolvedValue(false);
    admin.current = { auth: { admin: { createUser } } };
  });
  const reg = (fields: Record<string, string>) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries({ name: "Nia New", email: "nia@example.com", password: "lotus-pose-9", ...fields })) fd.set(k, v);
    return fd;
  };

  it("makes the account with a password and signs them straight in, without an email", async () => {
    const f = useFake({ user: null, rpc: { sign_in_gate: () => "ok" } });
    expect(await registerAccount(reg({ name: " Nia New ", email: "Nia@Example.com", phone: "(502) 555-0123" }))).toEqual({ ok: true, next: "/app" });
    expect(f.calls.rpc[0]).toEqual({ fn: "sign_in_gate", args: { p_email: "nia@example.com", p_name: "Nia New" } });
    expect(createUser).toHaveBeenCalledWith({
      email: "nia@example.com",
      password: "lotus-pose-9",
      email_confirm: true,
      user_metadata: { full_name: "Nia New", contact_phone: "+15025550123" },
    });
    expect(f.calls.auth).toContainEqual({ fn: "signInWithPassword", args: { email: "nia@example.com", password: "lotus-pose-9" } });
    expect(sendMagicLink).not.toHaveBeenCalled();
  });

  it("from the Cue Coach page, opens the Coach", async () => {
    useFake({ user: null, rpc: { sign_in_gate: () => "ok" } });
    expect(await registerAccount(reg({ next: "/app/coach" }))).toEqual({ ok: true, next: "/app/coach" });
    expect(createUser.mock.calls[0][0].user_metadata).toEqual({ full_name: "Nia New", signup_for: "cue-coach" });
  });

  it("checks the form before asking anything", async () => {
    const f = useFake({ user: null });
    expect(await registerAccount(reg({ name: "" }))).toMatchObject({ ok: false, field: "name" });
    expect(await registerAccount(reg({ email: "nope" }))).toMatchObject({ ok: false, field: "email" });
    expect(await registerAccount(reg({ password: "short" }))).toMatchObject({ ok: false, field: "password" });
    expect(await registerAccount(reg({ phone: "555" }))).toMatchObject({ ok: false, field: "phone" });
    expect(f.calls.rpc).toHaveLength(0);
    expect(createUser).not.toHaveBeenCalled();
  });

  it("says when the email already has an account", async () => {
    useFake({ user: null, rpc: { sign_in_gate: () => "ok" } });
    createUser.mockResolvedValue({ data: { user: null }, error: { code: "email_exists", message: "exists" } });
    expect(await registerAccount(reg({}))).toMatchObject({ ok: false, field: "email", error: expect.stringMatching(/already an account/) });
  });

  it("turns away a script that filled the hidden field or was too fast", async () => {
    const f = useFake({ user: null, rpc: { sign_in_gate: () => "ok" } });
    expect((await registerAccount(reg({ hp_extra: "http://spam.example" }))).ok).toBe(false);
    expect((await registerAccount(reg({ form_started: String(Date.now()) }))).ok).toBe(false);
    expect(f.calls.rpc).toHaveLength(0);
    expect(createUser).not.toHaveBeenCalled();
  });

  it("still lets someone in when BotID isn't sure (private windows, privacy settings)", async () => {
    useFake({ user: null, rpc: { sign_in_gate: () => "ok" } });
    looksLikeBot.mockResolvedValue(true);
    expect(await registerAccount(reg({ form_started: String(Date.now() - 30_000) }))).toEqual({ ok: true, next: "/app" });
    expect(createUser).toHaveBeenCalled();
  });

  it("won't make an account for an email the school declined or turned off", async () => {
    useFake({ user: null, rpc: { sign_in_gate: () => "pending" } });
    expect((await registerAccount(reg({}))).ok).toBe(false);
    useFake({ user: null, rpc: { sign_in_gate: () => "off" } });
    expect(await registerAccount(reg({}))).toEqual({
      ok: false,
      error: "This account is turned off. If you think that's a mistake, please contact the school.",
    });
    expect(createUser).not.toHaveBeenCalled();
  });

  it("without the secret key, uses Supabase's own sign-up", async () => {
    admin.current = null;
    const f = useFake({ user: null, rpc: { sign_in_gate: () => "ok" } });
    expect((await registerAccount(reg({}))).ok).toBe(true);
    expect(f.calls.auth[0]).toMatchObject({ fn: "signUp", args: { email: "nia@example.com", password: "lotus-pose-9" } });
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
