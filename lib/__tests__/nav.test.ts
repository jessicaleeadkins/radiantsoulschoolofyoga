import { badgeFor, isActive, tabActive, tabsFor, teachTabs } from "@/lib/nav";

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

describe("teachTabs", () => {
  it("teachers get Today, Review, Curriculum and Classes; admins also get People", () => {
    expect(teachTabs("teacher").map((t) => t.label)).toEqual(["Today", "Review", "Curriculum", "Classes"]);
    expect(teachTabs("admin").map((t) => t.label)).toEqual(["Today", "Review", "Curriculum", "Classes", "People"]);
  });
  it("lights a tab for every page it holds", () => {
    const [today, review, curriculum, classes] = teachTabs("teacher");
    expect(tabActive("/teach", today)).toBe(true);
    expect(tabActive("/teach/announcements", today)).toBe(true);
    expect(tabActive("/teach/review", today)).toBe(false);
    expect(tabActive("/teach/hours", review)).toBe(true);
    expect(tabActive("/teach/modules/abc", curriculum)).toBe(true);
    expect(tabActive("/teach/content", curriculum)).toBe(true);
    expect(tabActive("/teach/library", classes)).toBe(true);
  });
  it("student tabs still match by their own path", () => {
    expect(tabActive("/app/training/x", tabsFor("trainee")[1])).toBe(true);
  });
});

describe("badgeFor", () => {
  const badges = { training: 2, library: 0, community: 12 };
  it("puts each count on its tab", () => {
    expect(badgeFor("/app/training", badges, "/app")).toBe("2");
    expect(badgeFor("/app/community", badges, "/app")).toBe("9+");
  });
  it("shows nothing for zero, for tabs without counts, or on the tab you're on", () => {
    expect(badgeFor("/app/library", badges, "/app")).toBeNull();
    expect(badgeFor("/app/classes", badges, "/app")).toBeNull();
    expect(badgeFor("/app/training", badges, "/app/training/abc")).toBeNull();
  });
});
