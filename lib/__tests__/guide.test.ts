import { WHATS_NEW, audienceFor, guideFor, guideProgress, tourFor, tourSteps, whatsNewSteps } from "@/lib/guide";

const TRAINEE = ["classes", "coach", "community", "hours", "library", "training"];
const MEMBER = ["classes", "community", "library"];

describe("audienceFor", () => {
  it("sorts accounts into teachers, trainees and members", () => {
    expect(audienceFor("admin", "free")).toBe("teacher");
    expect(audienceFor("teacher", "trainee")).toBe("teacher");
    expect(audienceFor("student", "trainee")).toBe("trainee");
    expect(audienceFor("student", "alumni")).toBe("trainee");
    expect(audienceFor("student", "member")).toBe("member");
    expect(audienceFor("student", "free")).toBe("member");
  });
});

describe("guideFor", () => {
  it("covers everything a trainee needs, in order", () => {
    expect(guideFor("trainee", { sections: TRAINEE, admin: false, free: false }).map((i) => i.key)).toEqual([
      "notifications",
      "menu",
      "module",
      "submit",
      "feedback",
      "new_modules",
      "coach",
      "hours",
      "classes",
      "community",
      "library",
    ]);
  });
  it("leaves out sections the role doesn't open", () => {
    const keys = guideFor("trainee", { sections: ["training", "hours"], admin: false, free: false }).map((i) => i.key);
    expect(keys).not.toContain("coach");
    expect(keys).not.toContain("community");
    expect(keys).toContain("hours");
  });
  it("offers membership to free accounts only", () => {
    expect(guideFor("member", { sections: MEMBER, admin: false, free: true }).map((i) => i.key)).toContain("membership");
    expect(guideFor("member", { sections: MEMBER, admin: false, free: false }).map((i) => i.key)).not.toContain("membership");
  });
  it("gives People to admins only, and admins every teaching item", () => {
    expect(guideFor("teacher", { sections: ["teach_review"], admin: false, free: false }).map((i) => i.key)).toEqual([
      "notifications",
      "teach_menu",
      "review_work",
      "approve_hours",
      "challenge",
      "announcement",
    ]);
    expect(guideFor("teacher", { sections: [], admin: true, free: false }).map((i) => i.key)).toContain("people");
  });
});

describe("guideProgress", () => {
  it("ticks what the app saw and what was marked by hand, and finds the next one", () => {
    const items = guideFor("member", { sections: MEMBER, admin: false, free: false });
    const p = guideProgress(items, { notifications: true, classes: false }, ["menu"]);
    expect(p.done).toBe(2);
    expect(p.next?.key).toBe("classes");
    expect(guideProgress(items, {}, items.map((i) => i.key)).next).toBeNull();
  });
});

describe("tourFor", () => {
  const me = { role: "student", level: "trainee", full_name: "Ana Ruiz", welcome_seen_at: null, whats_new_seen: null };
  it("welcomes someone new by first name, pointing at the menu, bell and More", () => {
    const t = tourFor(me, TRAINEE);
    expect(t?.kind).toBe("welcome");
    expect(t?.steps[0].title).toBe("Welcome, Ana to Radiant Soul");
    expect(t?.steps.map((s) => s.target)).toEqual([undefined, "menu", "bell", "more", undefined]);
  });
  it("shows What's new once to people already welcomed", () => {
    expect(tourFor({ ...me, welcome_seen_at: "2026-12-01" }, TRAINEE)?.kind).toBe("whats_new");
    expect(tourFor({ ...me, welcome_seen_at: "2026-12-01", whats_new_seen: WHATS_NEW }, TRAINEE)).toBeNull();
  });
  it("mentions the Coach only to those who have it", () => {
    expect(whatsNewSteps("trainee", true)).toHaveLength(3);
    expect(whatsNewSteps("member", false)).toHaveLength(2);
    expect(tourSteps("member", null)[0].title).toBe("Welcome to Radiant Soul");
  });
});
