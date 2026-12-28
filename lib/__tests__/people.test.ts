import { inFilter, matches, tagsFor } from "@/lib/people";

const ana = { id: "a", email: "ana@example.com", full_name: "Ana Ray", role: "student", level: "trainee", program: "200HR" };
const tess = { id: "t", email: "tess@example.com", full_name: "Tess", role: "teacher", level: "free", program: null };
const off = { id: "o", email: "o@example.com", full_name: null, role: "student", level: "member", program: null, disabled_at: "2026-12-01" };

describe("people filters", () => {
  it("sorts people into trainees, staff and turned off", () => {
    expect(inFilter(ana, "trainee")).toBe(true);
    expect(inFilter(tess, "staff")).toBe(true);
    expect(inFilter(tess, "free")).toBe(false);
    expect(inFilter(off, "off")).toBe(true);
    expect(inFilter(off, "all")).toBe(true);
  });
  it("finds by name or email", () => {
    expect(matches(ana, "ray")).toBe(true);
    expect(matches(ana, "ANA@")).toBe(true);
    expect(matches(ana, "zzz")).toBe(false);
    expect(matches(ana, " ")).toBe(true);
  });
  it("finds by phone, however it's typed", () => {
    const withPhone = { ...ana, phone: "+15025550123" };
    expect(matches(withPhone, "(502) 555")).toBe(true);
    expect(matches(withPhone, "0123")).toBe(true);
    expect(matches(withPhone, "999")).toBe(false);
    expect(matches(ana, "502")).toBe(false);
  });
  it("tags each row", () => {
    expect(tagsFor(ana, "Radiance Winter 2026")).toEqual(["Student · in training", "200HR", "Radiance Winter 2026"]);
    expect(tagsFor(tess)).toEqual(["Teacher"]);
    expect(tagsFor({ ...ana, level: "alumni" })).toEqual(["Student · graduate", "200HR"]);
    expect(tagsFor({ ...off, role: "member" })).toEqual(["Member"]);
    expect(tagsFor({ ...off, role: "member", level: "free" })).toEqual(["Member · free"]);
  });
});
