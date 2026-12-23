import { RENTAL_HOURS, untilLabel } from "@/lib/rentals";

describe("rentals", () => {
  it("names when a rental runs out, in Eastern time", () => {
    expect(untilLabel("2026-12-25T01:00:00Z")).toBe("Thu 8:00 PM");
    expect(RENTAL_HOURS).toBe(48);
  });
});
