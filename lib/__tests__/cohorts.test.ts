import { daysBetween, pickCohort, shiftSchedule } from "@/lib/cohorts";

describe("shiftSchedule", () => {
  it("moves every date by the gap between the two start dates", () => {
    const from = [
      { module_id: "m1", opens_on: "2026-01-10" },
      { module_id: "m2", opens_on: "2026-02-07" },
    ];
    expect(shiftSchedule(from, "2026-01-10", "2026-09-12")).toEqual([
      { module_id: "m1", opens_on: "2026-09-12" },
      { module_id: "m2", opens_on: "2026-10-10" },
    ]);
  });
  it("uses the earliest module date when the source has no start date", () => {
    expect(shiftSchedule([{ module_id: "m1", opens_on: "2026-01-12" }], null, "2026-03-01")).toEqual([
      { module_id: "m1", opens_on: "2026-03-01" },
    ]);
  });
  it("returns nothing for an empty schedule", () => {
    expect(shiftSchedule([], "2026-01-01", "2026-03-01")).toEqual([]);
  });
});

describe("daysBetween", () => {
  it("counts calendar days", () => {
    expect(daysBetween("2026-01-10", "2026-02-07")).toBe(28);
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
  });
});

describe("pickCohort", () => {
  const cohorts = [
    { id: "a", program: "200HR", starts_on: "2025-01-05" },
    { id: "b", program: "200HR", starts_on: "2026-01-10" },
    { id: "c", program: "300HR", starts_on: "2026-01-10" },
    { id: "d", program: "200HR", starts_on: null },
  ];
  it("keeps the one asked for when it belongs to the program", () => {
    expect(pickCohort(cohorts, "200HR", "a")?.id).toBe("a");
  });
  it("otherwise picks the program's newest by start date", () => {
    expect(pickCohort(cohorts, "200HR", "c")?.id).toBe("b");
    expect(pickCohort(cohorts, "300HR", undefined)?.id).toBe("c");
  });
  it("returns null when the program has none", () => {
    expect(pickCohort([], "200HR", undefined)).toBeNull();
  });
});
