import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
const sendMagicLink = vi.hoisted(() => vi.fn());
vi.mock("@/lib/magicLink", () => ({ sendMagicLink }));
import { useFake } from "@/test/mockServer";
import { approveRequest, declineRequest, inviteUser } from "@/app/teach/users/actions";

function setup(role: "admin" | "teacher") {
  return useFake({
    user: { id: "me" },
    tables: {
      profiles: [{ id: "me", role }],
      access_requests: [{ email: "new@example.com", full_name: "Nia New", status: "pending", source: "request" }],
    },
  });
}

beforeEach(() => {
  sendMagicLink.mockReset();
  sendMagicLink.mockResolvedValue({ ok: true });
});

describe("approveRequest", () => {
  it("approves and emails the sign-in link", async () => {
    const f = setup("admin");
    expect(await approveRequest("new@example.com")).toEqual({ ok: true });
    expect(f.tables.access_requests[0]).toMatchObject({ status: "approved", decided_by: "me" });
    expect(sendMagicLink).toHaveBeenCalledWith("new@example.com", "Nia New");
  });

  it("only admins approve", async () => {
    setup("teacher");
    expect(await approveRequest("new@example.com")).toEqual({ ok: false, error: "Only admins can do that." });
    expect(sendMagicLink).not.toHaveBeenCalled();
  });

  it("says so when the email could not be sent, but keeps the approval", async () => {
    const f = setup("admin");
    sendMagicLink.mockResolvedValue({ ok: false, error: "We couldn't send the link. Please try again in a minute." });
    expect(await approveRequest("new@example.com")).toEqual({
      ok: false,
      error: "Approved, but the email didn't go out. They can sign in from the sign-in page, or try Approve again in a minute.",
    });
    expect(f.tables.access_requests[0].status).toBe("approved");
  });
});

describe("declineRequest", () => {
  it("declines quietly, with no email", async () => {
    const f = setup("admin");
    expect(await declineRequest("new@example.com")).toEqual({ ok: true });
    expect(f.tables.access_requests[0].status).toBe("declined");
    expect(sendMagicLink).not.toHaveBeenCalled();
  });
});

describe("inviteUser", () => {
  it("adds an approved invite and emails the link", async () => {
    const f = setup("admin");
    expect(await inviteUser({ email: " Zoe@Example.com ", fullName: "Zoe Zen" })).toEqual({ ok: true });
    expect(f.calls.insert[0]).toMatchObject({
      table: "access_requests",
      row: { email: "zoe@example.com", full_name: "Zoe Zen", status: "approved", source: "invite", decided_by: "me" },
    });
    expect(sendMagicLink).toHaveBeenCalledWith("zoe@example.com", "Zoe Zen");
  });

  it("approves an existing request instead of adding a second one", async () => {
    const f = setup("admin");
    expect(await inviteUser({ email: "new@example.com", fullName: "" })).toEqual({ ok: true });
    expect(f.calls.insert).toHaveLength(0);
    expect(f.tables.access_requests[0].status).toBe("approved");
  });

  it("needs a real email", async () => {
    setup("admin");
    expect(await inviteUser({ email: "nope", fullName: "x" })).toEqual({ ok: false, error: "Please enter a valid email." });
  });
});
