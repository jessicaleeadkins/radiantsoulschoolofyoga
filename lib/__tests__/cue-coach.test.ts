import { coachPriceLine, includesCoach, includesMembership, livePlan } from "@/lib/cue-coach";

describe("Cue Coach plans", () => {
  it("reads the live plan", () => {
    expect(livePlan({ plan: "coach", status: "active" })).toBe("coach");
    expect(livePlan({ plan: "teacher", status: "past_due" })).toBe("teacher");
    expect(livePlan({ plan: "member", status: "trialing" })).toBe("member");
    expect(livePlan({ plan: "coach", status: "canceled" })).toBeNull();
    expect(livePlan(null)).toBeNull();
  });

  it("keeps the Coach and the membership apart", () => {
    expect(includesCoach("coach")).toBe(true);
    expect(includesCoach("teacher")).toBe(true);
    expect(includesCoach("member")).toBe(false);
    expect(includesMembership("coach")).toBe(false);
    expect(includesMembership("teacher")).toBe(true);
  });

  it("says the price", () => {
    expect(coachPriceLine(1499, 11900)).toBe("$14.99 a month or $119 a year");
    expect(coachPriceLine(1499, null)).toBe("$14.99 a month");
    expect(coachPriceLine(null, 11900)).toBeNull();
  });
});
