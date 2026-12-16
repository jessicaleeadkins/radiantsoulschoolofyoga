import { weekOf, weekStreak } from "@/lib/streak";

describe("weekOf", () => {
  it("finds the Monday", () => {
    expect(weekOf("2026-12-16")).toBe("2026-12-14");
    expect(weekOf("2026-12-14")).toBe("2026-12-14");
    expect(weekOf("2026-12-20")).toBe("2026-12-14");
  });
});

describe("weekStreak", () => {
  it("counts weeks in a row ending this week", () => {
    expect(weekStreak(["2026-12-14", "2026-12-07", "2026-11-30", "2026-11-16"], "2026-12-16")).toBe(3);
  });
  it("keeps last week's streak while this week has no class yet", () => {
    expect(weekStreak(["2026-12-07", "2026-11-30"], "2026-12-14")).toBe(2);
  });
  it("is zero after a missed week, or with no classes", () => {
    expect(weekStreak(["2026-11-30"], "2026-12-16")).toBe(0);
    expect(weekStreak([], "2026-12-16")).toBe(0);
  });
});
