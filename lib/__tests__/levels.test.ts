import { applyLevelEvent, classesIncluded, hasMemberPerks, hasTraining, isGraduate, type Level } from "@/lib/levels";

const s = (level: Level, modulesPaused = false) => ({ level, modulesPaused });

describe("applyLevelEvent", () => {
  it("membership_started moves free to member", () => {
    expect(applyLevelEvent(s("free"), "membership_started")).toEqual(s("member"));
  });
  it("membership_started keeps trainee and alumni", () => {
    expect(applyLevelEvent(s("trainee"), "membership_started")).toEqual(s("trainee"));
    expect(applyLevelEvent(s("alumni"), "membership_started")).toEqual(s("alumni"));
  });
  it("membership_ended moves member to free", () => {
    expect(applyLevelEvent(s("member"), "membership_ended")).toEqual(s("free"));
  });
  it("membership_ended keeps alumni", () => {
    expect(applyLevelEvent(s("alumni"), "membership_ended")).toEqual(s("alumni"));
  });
  it("membership_ended keeps trainee", () => {
    expect(applyLevelEvent(s("trainee", true), "membership_ended")).toEqual(s("trainee", true));
  });
  it("enrolled moves any level to trainee", () => {
    for (const level of ["free", "member", "trainee", "alumni"] as Level[]) {
      expect(applyLevelEvent(s(level), "enrolled").level).toBe("trainee");
    }
  });
  it("graduated moves trainee to alumni and clears modulesPaused", () => {
    expect(applyLevelEvent(s("trainee", true), "graduated")).toEqual(s("alumni", false));
  });
  it("plan_overdue_14d sets modulesPaused without changing level", () => {
    expect(applyLevelEvent(s("trainee"), "plan_overdue_14d")).toEqual(s("trainee", true));
  });
  it("plan_caught_up clears modulesPaused", () => {
    expect(applyLevelEvent(s("trainee", true), "plan_caught_up")).toEqual(s("trainee", false));
  });
});

describe("classesIncluded", () => {
  it("includes live classes for members, trainees and staff, not free accounts or graduates without the membership", () => {
    expect(classesIncluded({ level: "member", role: "student" })).toBe(true);
    expect(classesIncluded({ level: "trainee", role: "student" })).toBe(true);
    expect(classesIncluded({ level: "free", role: "teacher" })).toBe(true);
    expect(classesIncluded({ level: "free", role: "student" })).toBe(false);
    expect(classesIncluded({ level: "alumni", role: "student" })).toBe(false);
  });
});

describe("students and members", () => {
  it("tells who has a training, who graduated, and who gets member perks", () => {
    const trainee = { role: "student", level: "trainee", program: "300HR" };
    const grad = { role: "student", level: "alumni", program: "200HR" };
    const gradMember = { role: "student", level: "member", program: "200HR" };
    const member = { role: "member", level: "member", program: null };
    expect([trainee, grad, gradMember, member].map(hasTraining)).toEqual([true, true, true, false]);
    expect([trainee, grad, gradMember, member].map(isGraduate)).toEqual([false, true, true, false]);
    expect([trainee, grad, gradMember, member].map(hasMemberPerks)).toEqual([true, false, true, true]);
    expect(hasTraining({ role: "teacher", level: "trainee", program: "200HR" })).toBe(true);
  });
});
