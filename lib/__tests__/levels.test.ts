import { describe, it, expect } from "vitest";
import { applyLevelEvent, type Level } from "../levels";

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
