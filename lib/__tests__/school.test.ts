import { shiftDate } from "@/lib/school";

describe("shiftDate", () => {
  it("steps back a day across a month end", () => {
    expect(shiftDate("2026-12-01", -1)).toBe("2026-11-30");
  });
  it("steps back across a year end", () => {
    expect(shiftDate("2027-01-01", -1)).toBe("2026-12-31");
  });
});
