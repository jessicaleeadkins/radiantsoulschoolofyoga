import { filledByScript, parseSignup, passwordProblem } from "@/lib/signup";

const form = (fields: Record<string, string>) => ({ get: (name: string) => fields[name] ?? null });

describe("parseSignup", () => {
  it("reads a full form", () => {
    expect(parseSignup(form({ name: " Nia New ", email: " Nia@Example.com ", password: "lotus-pose-9", phone: "(502) 555-0123" }))).toEqual({
      ok: true,
      value: { name: "Nia New", email: "nia@example.com", password: "lotus-pose-9", phone: "+15025550123" },
    });
  });

  it("doesn't need a phone", () => {
    const result = parseSignup(form({ name: "Nia", email: "nia@example.com", password: "lotus-pose-9" }));
    expect(result.ok && result.value.phone).toBe(null);
  });

  it("says which field to fix, top to bottom", () => {
    expect(parseSignup(form({ email: "nope" }))).toMatchObject({ ok: false, field: "name" });
    expect(parseSignup(form({ name: "Nia", email: "nope" }))).toMatchObject({ ok: false, field: "email" });
    expect(parseSignup(form({ name: "Nia", email: "nia@example.com", password: "short" }))).toMatchObject({ ok: false, field: "password" });
    expect(parseSignup(form({ name: "Nia", email: "nia@example.com", password: "lotus-pose-9", phone: "555" }))).toMatchObject({
      ok: false,
      field: "phone",
    });
  });
});

describe("filledByScript", () => {
  const now = 1_000_000;
  it("lets a person through", () => {
    expect(filledByScript(form({ form_started: String(now - 20_000) }), now)).toBe(false);
    expect(filledByScript(form({}), now)).toBe(false);
  });
  it("catches the hidden field filled in, or a form sent back in under a second and a half", () => {
    expect(filledByScript(form({ hp_extra: "x" }), now)).toBe(true);
    expect(filledByScript(form({ form_started: String(now - 500) }), now)).toBe(true);
  });
});

describe("passwordProblem", () => {
  it("wants 8 to 72 characters", () => {
    expect(passwordProblem("1234567")).toMatch(/at least 8/);
    expect(passwordProblem("12345678")).toBe(null);
    expect(passwordProblem("x".repeat(73))).toMatch(/under 72/);
  });
});
