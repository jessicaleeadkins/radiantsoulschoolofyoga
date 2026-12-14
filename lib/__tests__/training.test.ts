import { isModuleOpen, latestByAssignment, moduleProgress, nextLesson, opensLabel } from "@/lib/training";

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
