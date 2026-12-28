import { formatPhone, INVALID_PHONE, normalizePhone } from "@/lib/phone";

describe("normalizePhone", () => {
  it("is optional", () => {
    expect(normalizePhone("")).toEqual({ ok: true, value: null });
    expect(normalizePhone("   ")).toEqual({ ok: true, value: null });
    expect(normalizePhone(undefined)).toEqual({ ok: true, value: null });
  });

  it("takes a US number however it's typed", () => {
    for (const typed of ["(502) 555-0123", "502-555-0123", "502.555.0123", "5025550123", "1 502 555 0123", "+1 (502) 555-0123"]) {
      expect(normalizePhone(typed)).toEqual({ ok: true, value: "+15025550123" });
    }
  });

  it("takes another country's number with its + code", () => {
    expect(normalizePhone("+44 20 7946 0958")).toEqual({ ok: true, value: "+442079460958" });
  });

  it("turns down a short or made-up number", () => {
    for (const typed of ["555-0123", "call me", "502555012345", "+1 23"]) {
      expect(normalizePhone(typed)).toEqual({ ok: false, error: INVALID_PHONE });
    }
  });
});

describe("formatPhone", () => {
  it("writes a US number the usual way", () => {
    expect(formatPhone("+15025550123")).toBe("(502) 555-0123");
  });
  it("leaves other numbers as saved, and nothing as nothing", () => {
    expect(formatPhone("+442079460958")).toBe("+442079460958");
    expect(formatPhone(null)).toBe("");
  });
});
