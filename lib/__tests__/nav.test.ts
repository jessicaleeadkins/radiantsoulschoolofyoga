import { appChoices, appPicks, badgeFor, isActive, moreFor, sectionForPath, tabActive, tabsFor, teachChoices, teachMore, teachTabs } from "@/lib/nav";

const TRAINEE = ["classes", "coach", "community", "hours", "library", "training"];

describe("tabsFor", () => {
  it("gives trainees five tabs: Training holds Hours, Classes holds the Library", () => {
    const tabs = tabsFor(TRAINEE);
    expect(tabs.map((t) => t.label)).toEqual(["Home", "Training", "Coach", "Classes", "Community"]);
    expect(tabActive("/app/hours", tabs[1])).toBe(true);
    expect(tabActive("/app/log", tabs[1])).toBe(true);
    expect(tabActive("/app/assignments", tabs[1])).toBe(true);
    expect(tabActive("/app/reading", tabs[1])).toBe(true);
    expect(tabs.at(3)?.short).toBeUndefined();
    expect(tabsFor(TRAINEE, ["library"]).at(1)).toMatchObject({ label: "Video library", short: "Videos" });
    expect(tabActive("/app/library/abc", tabs[3])).toBe(true);
  });
  it("gives free accounts and members Home, Classes and Community", () => {
    expect(tabsFor(["community", "library", "classes"]).map((t) => t.label)).toEqual(["Home", "Classes", "Community"]);
  });
  it("puts the inside page in its outer page's spot when the role only has the inside one", () => {
    expect(tabsFor(["library", "hours"]).map((t) => t.label)).toEqual(["Home", "Hours", "Video library"]);
  });
  it("follows a saved menu, in its order, leaving out what the role can't open", () => {
    expect(tabsFor(TRAINEE, ["community", "hours", "library"]).map((t) => t.label)).toEqual(["Home", "Community", "Hours", "Video library"]);
    expect(tabsFor(["classes", "community"], ["training", "community"]).map((t) => t.label)).toEqual(["Home", "Community"]);
    expect(tabsFor(TRAINEE, []).map((t) => t.label)).toEqual(["Home"]);
  });
  it("never passes five tabs, and skips repeats", () => {
    expect(tabsFor(TRAINEE, ["coach", "coach", "hours", "library", "training", "community"]).map((t) => t.label)).toEqual([
      "Home",
      "Coach",
      "Hours",
      "Video library",
      "Training",
    ]);
  });
  it("lights Hours on its own tab once it has one, not Training", () => {
    const tabs = tabsFor(TRAINEE, ["training", "hours"]);
    expect(tabActive("/app/hours", tabs[1])).toBe(false);
    expect(tabActive("/app/hours", tabs[2])).toBe(true);
  });
  it("leaves out teaching sections and anything unknown", () => {
    expect(tabsFor(["teach_review", "nope"]).map((t) => t.label)).toEqual(["Home"]);
  });
});

describe("moreFor and appChoices", () => {
  it("lists what's left out of the menu, for the More list", () => {
    expect(moreFor(TRAINEE).map((t) => t.label)).toEqual(["Hours", "Reading library", "Recorded lectures", "Video library"]);
    expect(moreFor(TRAINEE, ["coach"]).map((t) => t.label)).toEqual(["Training", "Hours", "Reading library", "Recorded lectures", "Classes", "Video library", "Community"]);
  });
  it("offers only the places the role opens", () => {
    expect(appChoices(["classes", "community"]).map((c) => c.key)).toEqual(["classes", "community"]);
    expect(appPicks(TRAINEE)).toEqual(["training", "coach", "classes", "community"]);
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
  it("follows a saved teaching menu, and never gives People to a teacher", () => {
    expect(teachTabs("admin", [], ["people", "review"]).map((t) => t.label)).toEqual(["Today", "People", "Review"]);
    expect(teachTabs("teacher", TEACHER, ["people", "classes"]).map((t) => t.label)).toEqual(["Today", "Classes"]);
    expect(teachMore("admin", [], ["people", "review"]).map((t) => t.label)).toEqual(["Curriculum", "Classes"]);
    expect(teachChoices("teacher", TEACHER).map((c) => c.key)).toEqual(["review", "curriculum", "classes"]);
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
