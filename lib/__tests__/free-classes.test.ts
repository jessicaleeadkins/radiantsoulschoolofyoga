import { freeState, limitMessage, monthKey, readFreeClasses, usageLine } from "@/lib/free-classes";

const f = readFreeClasses({ cap: 5, used: { "2027-01": 5, "2026-12": 2, bad: 3 }, claimed: ["a", 3], streams: ["s"] });

describe("free classes", () => {
  it("reads the database answer, dropping bad values", () => {
    expect(f).toEqual({ cap: 5, used: { "2027-01": 5, "2026-12": 2 }, claimed: ["a"], streams: ["s"] });
    expect(readFreeClasses(null).cap).toBeNull();
  });

  it("puts a class in its month at the school", () => {
    // 11pm Eastern on Dec 31 is already January in UTC.
    expect(monthKey("2027-01-01T04:00:00Z")).toBe("2026-12");
    expect(monthKey("2027-01-01T06:00:00Z")).toBe("2027-01");
  });

  it("knows which classes are open, taken or over the limit", () => {
    expect(freeState("a", "2027-01-10T15:00:00Z", f)).toBe("claimed");
    expect(freeState("b", "2027-01-10T15:00:00Z", f)).toBe("limit");
    expect(freeState("b", "2026-12-20T15:00:00Z", f)).toBe("open");
    expect(freeState("b", "2027-01-10T15:00:00Z", { ...f, cap: null })).toBe("open");
  });

  it("says how many are used", () => {
    expect(usageLine(f, new Date("2026-12-20T15:00:00Z"))).toBe("You've taken 2 of your 5 free classes for December.");
    expect(usageLine(f, new Date("2027-01-20T15:00:00Z"))).toBe("You've taken all 5 of your free classes for January.");
    expect(usageLine({ ...f, cap: null })).toBeNull();
    expect(limitMessage(5, "2027-01-10T15:00:00Z")).toBe("You've used your 5 free classes for January.");
  });
});
