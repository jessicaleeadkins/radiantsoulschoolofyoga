import { badgeFor, isActive, sectionForPath, tabActive, tabsFor, teachTabs } from "@/lib/nav";

const TRAINEE = ["classes", "coach", "community", "hours", "library", "training"];

describe("tabsFor", () => {
  it("shows Home, then each section the role sees, in the same order", () => {
    expect(tabsFor(TRAINEE).map((t) => t.label)).toEqual(["Home", "Training", "Coach", "Hours", "Classes", "Library", "Community"]);
    expect(tabsFor(["community", "library", "classes"]).map((t) => t.label)).toEqual(["Home", "Classes", "Library", "Community"]);
  });
  it("leaves out teaching sections and anything unknown", () => {
    expect(tabsFor(["teach_review", "nope"]).map((t) => t.label)).toEqual(["Home"]);
  });
});

describe("sectionForPath", () => {
  it("finds the section a page belongs to", () => {
    expect(sectionForPath("/app/library/abc")).toBe("library");
    expect(sectionForPath("/app/assignments")).toBe("training");
    expect(sectionForPath("/teach/modules/x")).toBe("teach_curriculum");
    expect(sectionForPath("/teach/hours")).toBe("teach_review");
    expect(sectionForPath("/teach/library")).toBe("teach_classes");
    expect(sectionForPath("/app/coach/abc")).toBe("coach");
    expect(sectionForPath("/teach/coach")).toBe("teach_review");
  });
  it("leaves Home, Settings and Today to everyone", () => {
    expect(sectionForPath("/app")).toBeNull();
    expect(sectionForPath("/app/settings")).toBeNull();
    expect(sectionForPath("/teach")).toBeNull();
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


const TEACHER = ["teach_classes", "teach_curriculum", "teach_review"];

describe("teachTabs", () => {
  it("teachers get Today and their teaching sections; admins also get People", () => {
    expect(teachTabs("teacher", TEACHER).map((t) => t.label)).toEqual(["Today", "Review", "Curriculum", "Classes"]);
    expect(teachTabs("admin", TEACHER).map((t) => t.label)).toEqual(["Today", "Review", "Curriculum", "Classes", "People"]);
    expect(teachTabs("teacher", ["teach_review"]).map((t) => t.label)).toEqual(["Today", "Review"]);
  });
  it("lights a tab for every page it holds", () => {
    const [today, review, curriculum, classes] = teachTabs("teacher", TEACHER);
    expect(tabActive("/teach", today)).toBe(true);
    expect(tabActive("/teach/announcements", today)).toBe(true);
    expect(tabActive("/teach/review", today)).toBe(false);
    expect(tabActive("/teach/hours", review)).toBe(true);
    expect(tabActive("/teach/modules/abc", curriculum)).toBe(true);
    expect(tabActive("/teach/content", curriculum)).toBe(true);
    expect(tabActive("/teach/library", classes)).toBe(true);
    expect(tabActive("/teach/roles", teachTabs("admin", TEACHER)[4])).toBe(true);
  });
  it("student tabs still match by their own path", () => {
    expect(tabActive("/app/training/x", tabsFor(TRAINEE)[1])).toBe(true);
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
