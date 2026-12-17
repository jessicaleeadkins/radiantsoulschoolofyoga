import { isLapsed, sortForTeachers, type StudyRow } from "@/lib/study";

const row = (name: string, lastDay: string | null, onBreak = false): StudyRow => ({ userId: name, name, program: "200HR", weeks: 0, lastDay, thisWeek: 0, onBreak });

describe("study list", () => {
  it("calls two weeks without study a lapse, unless it's a training break", () => {
    expect(isLapsed(row("a", "2026-12-03"), "2026-12-17")).toBe(true);
    expect(isLapsed(row("b", "2026-12-04"), "2026-12-17")).toBe(false);
    expect(isLapsed(row("c", null), "2026-12-17")).toBe(true);
    expect(isLapsed(row("d", null, true), "2026-12-17")).toBe(false);
  });

  it("puts lapsed trainees first, longest gap first", () => {
    const out = sortForTeachers([row("Zoe", "2026-12-16"), row("Bea", "2026-11-20"), row("Ana", "2026-12-15"), row("Cy", null)], "2026-12-17");
    expect(out.map((r) => r.name)).toEqual(["Cy", "Bea", "Ana", "Zoe"]);
  });
});
