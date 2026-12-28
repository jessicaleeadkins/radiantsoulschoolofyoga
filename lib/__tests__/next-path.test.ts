import { landingFor, safeNext } from "@/lib/next-path";

describe("landingFor", () => {
  it("opens Cue Coach sign-ups in the Coach", () => {
    expect(landingFor({ signup_for: "cue-coach", full_name: "Ana" })).toBe("/app/coach");
    expect(landingFor({ full_name: "Ana" })).toBe("/app");
    expect(landingFor(null)).toBe("/app");
  });
});

describe("safeNext", () => {
  it("keeps pages inside the app", () => {
    expect(safeNext("/app/coach")).toBe("/app/coach");
    expect(safeNext("/app")).toBe("/app");
  });
  it("sends anything else Home", () => {
    expect(safeNext("https://evil.example")).toBe("/app");
    expect(safeNext("//evil.example")).toBe("/app");
    expect(safeNext("/app//evil.example")).toBe("/app");
    expect(safeNext("/teach")).toBe("/app");
    expect(safeNext("/app/coach?x=1")).toBe("/app");
    expect(safeNext(null)).toBe("/app");
  });
});
