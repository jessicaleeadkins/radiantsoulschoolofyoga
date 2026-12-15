import { movedToPosition, forStudent, isModuleOpen, latestByAssignment, moduleProgress, movedOrder, modulePath, stepAfter, stepHref, nextLesson, opensLabel, summarizeAssignments } from "@/lib/training";

describe("isModuleOpen", () => {
  it("opens on its date in the school's time zone, not before", () => {
    expect(isModuleOpen("2026-12-14", "2026-12-14")).toBe(true);
    expect(isModuleOpen("2026-12-15", "2026-12-14")).toBe(false);
    expect(isModuleOpen("2026-10-18", "2026-12-14")).toBe(true);
  });
  it("keeps an unscheduled module closed", () => {
    expect(isModuleOpen(null, "2026-12-14")).toBe(false);
  });
});

describe("opensLabel", () => {
  it("says when a closed module opens", () => {
    expect(opensLabel("2027-01-10")).toBe("Opens Sun, Jan 10");
    expect(opensLabel(null)).toBe("Not scheduled yet");
  });
});

describe("moduleProgress", () => {
  it("counts finished lessons in the module only", () => {
    const lessons = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(moduleProgress(lessons, new Set(["a", "c", "zz"]))).toEqual({ done: 2, total: 3 });
    expect(moduleProgress([], new Set())).toEqual({ done: 0, total: 0 });
  });
});

describe("nextLesson", () => {
  it("is the first lesson not yet done, in order", () => {
    const lessons = [{ id: "a", sort: 2 }, { id: "b", sort: 1 }, { id: "c", sort: 3 }];
    expect(nextLesson(lessons, new Set(["b"]))?.id).toBe("a");
    expect(nextLesson(lessons, new Set(["a", "b", "c"]))).toBeNull();
  });
});

describe("latestByAssignment", () => {
  it("keeps only the newest submission per assignment", () => {
    const subs = [
      { assignment_id: "x", created_at: "2026-12-01T10:00:00Z", status: "needs_revision" },
      { assignment_id: "x", created_at: "2026-12-05T10:00:00Z", status: "submitted" },
      { assignment_id: "y", created_at: "2026-12-02T10:00:00Z", status: "passed" },
    ];
    const latest = latestByAssignment(subs);
    expect(latest.get("x")?.status).toBe("submitted");
    expect(latest.get("y")?.status).toBe("passed");
  });
});

describe("summarizeAssignments", () => {
  it("counts passed, waiting, needing revision and not started", () => {
    const latest = new Map([
      ["a1", { status: "passed" }],
      ["a2", { status: "submitted" }],
      ["a3", { status: "needs_revision" }],
    ]);
    expect(summarizeAssignments([{ id: "a1" }, { id: "a2" }, { id: "a3" }, { id: "a4" }], latest)).toEqual({
      total: 4,
      passed: 1,
      waiting: 1,
      needsRevision: 1,
      notStarted: 1,
    });
  });

  it("is all zeros with nothing released", () => {
    expect(summarizeAssignments([], new Map())).toEqual({ total: 0, passed: 0, waiting: 0, needsRevision: 0, notStarted: 0 });
  });
});

describe("canOpenModule", () => {
  const mod = { program: "200HR", opens_on: "2026-12-14" };
  it("opens a released module for its own students and for teachers", async () => {
    const { canOpenModule } = await import("@/lib/training");
    expect(canOpenModule(mod, { program: "200HR", role: "student" }, "2026-12-14")).toBe(true);
    expect(canOpenModule(mod, { program: "300HR", role: "student" }, "2026-12-14")).toBe(false);
    expect(canOpenModule(mod, { program: null, role: "admin" }, "2026-12-14")).toBe(true);
  });
  it("keeps an unreleased module closed, even for teachers", async () => {
    const { canOpenModule } = await import("@/lib/training");
    expect(canOpenModule({ program: "200HR", opens_on: null }, { program: null, role: "admin" }, "2026-12-14")).toBe(false);
  });
});

describe("lockedLessons", () => {
  const lessons = [
    { id: "l1", sort: 1 },
    { id: "l2", sort: 2 },
    { id: "l3", sort: 3 },
    { id: "l4", sort: 4 },
  ];
  it("locks everything after a lecture whose quiz isn't passed", async () => {
    const { lockedLessons } = await import("@/lib/training");
    expect([...lockedLessons(lessons, new Set(["l2"]), new Set(["l1"]))]).toEqual(["l3", "l4"]);
  });
  it("opens the rest once the quiz is passed", async () => {
    const { lockedLessons } = await import("@/lib/training");
    expect([...lockedLessons(lessons, new Set(["l2"]), new Set(["l2"]))]).toEqual([]);
  });
  it("leaves everything open when no lesson has a quiz", async () => {
    const { lockedLessons } = await import("@/lib/training");
    expect([...lockedLessons(lessons, new Set(), new Set())]).toEqual([]);
  });
  it("follows lesson order, not list order", async () => {
    const { lockedLessons } = await import("@/lib/training");
    expect([...lockedLessons([lessons[3], lessons[0], lessons[1]], new Set(["l1"]), new Set())]).toEqual(["l2", "l4"]);
  });
});

describe("modulePath", () => {
  it("puts lessons and assignments in one order by sort", () => {
    const path = modulePath(
      [{ id: "l1", sort: 1 }, { id: "l2", sort: 4 }],
      [{ id: "a1", sort: 2 }, { id: "a2", sort: 3 }],
    );
    expect(path.map((p) => `${p.type}:${p.item.id}`)).toEqual(["lesson:l1", "assignment:a1", "assignment:a2", "lesson:l2"]);
  });
});

describe("movedOrder", () => {
  const items = [{ id: "a", sort: 1 }, { id: "b", sort: 2 }, { id: "c", sort: 5 }];
  it("moves an item up and renumbers from 1", () => {
    expect(movedOrder(items, "c", "up")).toEqual([{ id: "a", sort: 1 }, { id: "c", sort: 2 }, { id: "b", sort: 3 }]);
  });
  it("moves an item down", () => {
    expect(movedOrder(items, "a", "down").map((i) => i.id)).toEqual(["b", "a", "c"]);
  });
  it("returns null at either end or for an unknown item", () => {
    expect(movedOrder(items, "a", "up")).toBeNull();
    expect(movedOrder(items, "c", "down")).toBeNull();
    expect(movedOrder(items, "zz", "up")).toBeNull();
  });
});

describe("stepAfter", () => {
  const lessons = [{ id: "l1", sort: 1 }, { id: "l2", sort: 3 }];
  const assignments = [{ id: "a1", sort: 2 }];
  it("finds the next step on the path, lesson or assignment", () => {
    expect(stepAfter(lessons, assignments, "l1")).toEqual({ type: "assignment", id: "a1" });
    expect(stepAfter(lessons, assignments, "a1")).toEqual({ type: "lesson", id: "l2" });
  });
  it("returns null after the last step", () => {
    expect(stepAfter(lessons, assignments, "l2")).toBeNull();
  });
  it("links each kind of step to its page", () => {
    expect(stepHref({ type: "lesson", id: "l2" })).toBe("/app/training/lesson/l2");
    expect(stepHref({ type: "assignment", id: "a1" })).toBe("/app/training/assignment/a1");
  });
});

describe("forStudent", () => {
  const choices = new Map([["m10", "Kundalini"]]);
  it("keeps shared items and the student's own extras", () => {
    expect(forStudent({ module_id: "m1", track: null, only_for: null }, "ana", choices)).toBe(true);
    expect(forStudent({ module_id: "m1", track: null, only_for: "ana" }, "ana", choices)).toBe(true);
  });
  it("drops another student's extra", () => {
    expect(forStudent({ module_id: "m1", track: null, only_for: "ben" }, "ana", choices)).toBe(false);
  });
  it("keeps only the chosen track, or every track when none is chosen", () => {
    expect(forStudent({ module_id: "m10", track: "Kundalini", only_for: null }, "ana", choices)).toBe(true);
    expect(forStudent({ module_id: "m10", track: "Healing-Centered", only_for: null }, "ana", choices)).toBe(false);
    expect(forStudent({ module_id: "m11", track: "Healing-Centered", only_for: null }, "ana", choices)).toBe(true);
  });
});

describe("movedToPosition", () => {
  const items = [{ id: "a", sort: 1 }, { id: "b", sort: 2 }, { id: "c", sort: 3 }, { id: "d", sort: 4 }];
  it("moves a step to the number typed, renumbering the rest", () => {
    expect(movedToPosition(items, "d", 2)?.map((i) => i.id)).toEqual(["a", "d", "b", "c"]);
    expect(movedToPosition(items, "a", 3)?.map((i) => `${i.id}${i.sort}`)).toEqual(["b1", "c2", "a3", "d4"]);
  });
  it("keeps numbers in range: below 1 is first, past the end is last", () => {
    expect(movedToPosition(items, "c", 0)?.map((i) => i.id)).toEqual(["c", "a", "b", "d"]);
    expect(movedToPosition(items, "a", 99)?.map((i) => i.id)).toEqual(["b", "c", "d", "a"]);
  });
  it("returns null when nothing moves", () => {
    expect(movedToPosition(items, "b", 2)).toBeNull();
    expect(movedToPosition(items, "zz", 1)).toBeNull();
  });
});
