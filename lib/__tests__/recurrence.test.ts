import { describeRecurrence, occurrences } from "@/lib/recurrence";

describe("occurrences", () => {
  it("every other day", () => {
    expect(occurrences("2026-12-14T18:00", { freq: "daily", interval: 2, weekdays: [], monthlyBy: "date", until: "2026-12-20" })).toEqual([
      "2026-12-14T18:00",
      "2026-12-16T18:00",
      "2026-12-18T18:00",
      "2026-12-20T18:00",
    ]);
  });

  it("weekly on chosen days, from the first chosen day on or after the start", () => {
    expect(occurrences("2026-12-14T09:30", { freq: "weekly", interval: 1, weekdays: [2, 4], monthlyBy: "date", until: "2026-12-24" })).toEqual([
      "2026-12-15T09:30",
      "2026-12-17T09:30",
      "2026-12-22T09:30",
      "2026-12-24T09:30",
    ]);
  });

  it("every other Sunday", () => {
    expect(occurrences("2026-12-20T18:00", { freq: "weekly", interval: 2, weekdays: [0], monthlyBy: "date", until: "2027-01-31" })).toEqual([
      "2026-12-20T18:00",
      "2027-01-03T18:00",
      "2027-01-17T18:00",
      "2027-01-31T18:00",
    ]);
  });

  it("weekly with no days chosen repeats on the start's weekday", () => {
    expect(occurrences("2026-12-20T18:00", { freq: "weekly", interval: 1, weekdays: [], monthlyBy: "date", until: "2027-01-03" })).toEqual([
      "2026-12-20T18:00",
      "2026-12-27T18:00",
      "2027-01-03T18:00",
    ]);
  });

  it("monthly on the 2nd Sunday", () => {
    expect(occurrences("2026-12-13T10:00", { freq: "monthly", interval: 1, weekdays: [], monthlyBy: "weekday", until: "2027-03-31" })).toEqual([
      "2026-12-13T10:00",
      "2027-01-10T10:00",
      "2027-02-14T10:00",
      "2027-03-14T10:00",
    ]);
  });

  it("monthly on the 31st skips months without one", () => {
    expect(occurrences("2027-01-31T10:00", { freq: "monthly", interval: 1, weekdays: [], monthlyBy: "date", until: "2027-05-31" })).toEqual([
      "2027-01-31T10:00",
      "2027-03-31T10:00",
      "2027-05-31T10:00",
    ]);
  });

  it("stops at 366 classes", () => {
    expect(occurrences("2026-12-14T06:00", { freq: "daily", interval: 1, weekdays: [], monthlyBy: "date", until: "2030-12-31" })).toHaveLength(366);
  });
});

describe("describeRecurrence", () => {
  it("reads like a sentence", () => {
    expect(describeRecurrence("2026-12-20T18:00", { freq: "weekly", interval: 2, weekdays: [0], monthlyBy: "date", until: "2027-01-31" })).toBe(
      "Every 2 weeks on Sunday until Jan 31, 2027",
    );
    expect(describeRecurrence("2026-12-13T10:00", { freq: "monthly", interval: 1, weekdays: [], monthlyBy: "weekday", until: "2027-03-31" })).toBe(
      "Every month on the 2nd Sunday until Mar 31, 2027",
    );
    expect(describeRecurrence("2026-12-14T10:00", { freq: "weekly", interval: 1, weekdays: [1, 3, 5], monthlyBy: "date", until: "2027-03-31" })).toBe(
      "Every week on Monday, Wednesday and Friday until Mar 31, 2027",
    );
  });
});
