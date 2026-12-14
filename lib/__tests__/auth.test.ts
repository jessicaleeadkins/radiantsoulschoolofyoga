import { isProtectedPath } from "@/lib/auth-paths";
import { isValidEmail } from "@/lib/email";

describe("isProtectedPath", () => {
  it("protects /app and /teach and everything below them", () => {
    expect(isProtectedPath("/app")).toBe(true);
    expect(isProtectedPath("/app/hours")).toBe(true);
    expect(isProtectedPath("/teach")).toBe(true);
    expect(isProtectedPath("/teach/review")).toBe(true);
  });
  it("leaves public pages open", () => {
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/login")).toBe(false);
    expect(isProtectedPath("/auth/callback")).toBe(false);
    expect(isProtectedPath("/apple")).toBe(false);
    expect(isProtectedPath("/teachers")).toBe(false);
  });
});

describe("isValidEmail", () => {
  it("accepts a normal address and rejects junk", () => {
    expect(isValidEmail("jess@radiantsoulschoolofyoga.com")).toBe(true);
    expect(isValidEmail("nope")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });
});
