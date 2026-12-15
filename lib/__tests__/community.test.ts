import { groupFor, isSchoolMember } from "@/lib/community";

describe("groupFor", () => {
  it("sends trainees and alumni to the school group", () => {
    for (const level of ["trainee", "alumni"]) {
      expect(groupFor(level, "student").url).toBe("https://www.facebook.com/groups/radiantsoulschoolofyoga");
    }
  });
  it("sends everyone else to the community group", () => {
    for (const level of ["free", "member"]) {
      expect(groupFor(level, "student").url).toBe("https://www.facebook.com/share/g/192eFFFPNS/");
    }
  });
  it("teachers count as the school", () => {
    expect(groupFor("free", "admin").url).toBe("https://www.facebook.com/groups/radiantsoulschoolofyoga");
  });
});

describe("isSchoolMember", () => {
  it("is trainees, alumni and staff", () => {
    expect(isSchoolMember("trainee", "student")).toBe(true);
    expect(isSchoolMember("member", "student")).toBe(false);
    expect(isSchoolMember("free", "teacher")).toBe(true);
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-12-14T20:00:00Z");
  it("reads naturally", async () => {
    const { timeAgo } = await import("@/lib/community");
    expect(timeAgo("2026-12-14T19:59:40Z", now)).toBe("just now");
    expect(timeAgo("2026-12-14T19:15:00Z", now)).toBe("45 min ago");
    expect(timeAgo("2026-12-14T17:00:00Z", now)).toBe("3 h ago");
    expect(timeAgo("2026-12-12T20:00:00Z", now)).toBe("2 days ago");
    expect(timeAgo("2026-11-01T20:00:00Z", now)).toBe("Nov 1");
  });
});
