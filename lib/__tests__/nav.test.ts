import { isActive, tabsFor } from "@/lib/nav";

describe("tabsFor", () => {
  it("trainees and alumni get training and hours", () => {
    expect(tabsFor("trainee").map((t) => t.label)).toEqual(["Home", "Training", "Hours", "Classes", "Community"]);
    expect(tabsFor("alumni").map((t) => t.label)).toEqual(["Home", "Training", "Hours", "Classes", "Community"]);
  });
  it("free accounts and members get classes and the library", () => {
    expect(tabsFor("free").map((t) => t.label)).toEqual(["Home", "Classes", "Library", "Community"]);
    expect(tabsFor("member").map((t) => t.label)).toEqual(["Home", "Classes", "Library", "Community"]);
  });
});

describe("isActive", () => {
  it("matches a section and its pages, and home only exactly", () => {
    expect(isActive("/app/training/abc", "/app/training")).toBe(true);
    expect(isActive("/app/training", "/app")).toBe(false);
    expect(isActive("/app", "/app")).toBe(true);
    expect(isActive("/app/trainingx", "/app/training")).toBe(false);
  });
});

describe("teachers", () => {
  it("get the training and hours tabs whatever their account level", () => {
    expect(tabsFor("free", "admin").map((t) => t.label)).toEqual(["Home", "Training", "Hours", "Classes", "Community"]);
  });
});
