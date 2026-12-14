import { describe, it, expect } from "vitest";
import { isProtectedPath } from "../routes";

describe("isProtectedPath", () => {
  it("isProtectedPath('/app') and ('/app/hours') are true; ('/', '/login', '/auth/callback') are false; ('/teach/review') is true", () => {
    expect(isProtectedPath("/app")).toBe(true);
    expect(isProtectedPath("/app/hours")).toBe(true);
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/login")).toBe(false);
    expect(isProtectedPath("/auth/callback")).toBe(false);
    expect(isProtectedPath("/teach/review")).toBe(true);
  });
  it("does not treat look-alike paths as protected", () => {
    expect(isProtectedPath("/apple")).toBe(false);
    expect(isProtectedPath("/teacher-bios")).toBe(false);
    expect(isProtectedPath("/teach")).toBe(true);
  });
});
