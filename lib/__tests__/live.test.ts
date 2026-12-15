import { classTimeLabel, isPast, schoolLocalToUtc } from "@/lib/live";

describe("schoolLocalToUtc", () => {
  it("reads a winter time as Eastern Standard Time", () => {
    expect(schoolLocalToUtc("2026-12-20T18:00")).toBe("2026-12-20T23:00:00.000Z");
  });
  it("reads a summer time as Eastern Daylight Time", () => {
    expect(schoolLocalToUtc("2027-07-04T09:30")).toBe("2027-07-04T13:30:00.000Z");
  });
  it("is null for something that is not a date and time", () => {
    expect(schoolLocalToUtc("tomorrow")).toBeNull();
  });
});

describe("classTimeLabel", () => {
  it("shows the day and the Eastern time", () => {
    expect(classTimeLabel("2026-12-20T23:00:00.000Z")).toBe("Sun, Dec 20 · 6:00 PM ET");
  });
});

describe("isPast", () => {
  it("is true once the class has ended", () => {
    const now = new Date("2026-12-20T23:30:00Z");
    expect(isPast("2026-12-20T23:00:00Z", 60, now)).toBe(false);
    expect(isPast("2026-12-20T22:00:00Z", 60, now)).toBe(true);
  });
});

describe("utcToSchoolLocal", () => {
  it("is the inverse of schoolLocalToUtc in winter and summer", async () => {
    const { utcToSchoolLocal } = await import("@/lib/live");
    expect(utcToSchoolLocal("2026-12-20T23:00:00.000Z")).toBe("2026-12-20T18:00");
    expect(utcToSchoolLocal("2027-07-04T13:30:00.000Z")).toBe("2027-07-04T09:30");
  });
});
