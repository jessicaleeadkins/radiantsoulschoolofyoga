import { readStreaks, secondsToCount, thisWeekLabel } from "@/lib/streaks";

describe("streaks", () => {
  it("reads the database's summary", () => {
    expect(
      readStreaks({ classes: 9, practice: { weeks: 3, this_week: 1, goal: 3 }, study: { weeks: 2, this_week: 4, goal: null, on_break: false } }),
    ).toEqual({ classes: 9, practice: { weeks: 3, thisWeek: 1, goal: 3 }, study: { weeks: 2, thisWeek: 4, goal: null, onBreak: false } });
    expect(readStreaks({ classes: 0, practice: { weeks: 0, this_week: 0, goal: null }, study: null }).study).toBeNull();
    expect(readStreaks(null).practice.weeks).toBe(0);
  });

  it("says this week's progress with or without a goal", () => {
    expect(thisWeekLabel(2, 3, ["practice", "practices"])).toBe("2 of 3 practices this week");
    expect(thisWeekLabel(1, null, ["study day", "study days"])).toBe("1 study day this week");
  });

  it("counts an on-demand class after 10 minutes, or most of a shorter one", () => {
    expect(secondsToCount(null)).toBe(600);
    expect(secondsToCount(3600)).toBe(600);
    expect(secondsToCount(300)).toBe(240);
    expect(secondsToCount(30)).toBe(60);
  });
});
