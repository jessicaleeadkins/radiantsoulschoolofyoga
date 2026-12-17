import { canViewAs, readViewAs, safeBack, sessionIdOf } from "@/lib/view-as";

const student = { id: "s", role: "student" as const };
const teacher = { id: "t", role: "teacher" as const };
const admin = { id: "a", role: "admin" as const };

describe("View as", () => {
  it("lets teachers view students, and admins view teachers too, but nobody views an admin", () => {
    expect(canViewAs(teacher, student)).toBe(true);
    expect(canViewAs(admin, student)).toBe(true);
    expect(canViewAs(admin, teacher)).toBe(true);
    expect(canViewAs(teacher, { id: "t2", role: "teacher" })).toBe(false);
    expect(canViewAs(admin, { id: "a2", role: "admin" })).toBe(false);
    expect(canViewAs(student, { id: "s2", role: "student" })).toBe(false);
    expect(canViewAs(admin, admin)).toBe(false);
    expect(canViewAs(admin, { ...student, disabled_at: "2026-12-01" })).toBe(false);
  });

  it("only trusts the cookie for the person being viewed", () => {
    const raw = JSON.stringify({ id: "v1", targetId: "s", name: "Ana Ruiz", readOnly: true, back: "/teach/users/s" });
    expect(readViewAs(raw, "s")).toEqual({ id: "v1", targetId: "s", name: "Ana Ruiz", readOnly: true, back: "/teach/users/s" });
    expect(readViewAs(raw, "someone-else")).toBeNull();
    expect(readViewAs("not json", "s")).toBeNull();
  });

  it("only goes back to a page on this site", () => {
    expect(safeBack("/teach/users/s")).toBe("/teach/users/s");
    expect(safeBack("//evil.example")).toBe("/teach/users");
    expect(safeBack("https://evil.example")).toBe("/teach/users");
  });

  it("reads the session id from an access token", () => {
    const payload = Buffer.from(JSON.stringify({ sub: "s", session_id: "abc-123" })).toString("base64url");
    expect(sessionIdOf(`h.${payload}.sig`)).toBe("abc-123");
    expect(sessionIdOf("garbage")).toBeNull();
  });
});
