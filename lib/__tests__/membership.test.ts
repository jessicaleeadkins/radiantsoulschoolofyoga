import { billingLine, renewalLine } from "@/lib/membership";

describe("billing wording", () => {
  it("says the monthly charge repeats until they cancel", () => {
    expect(billingLine("$25")).toContain("Renews automatically: your card is charged $25 every month, until you cancel.");
  });
  it("names the yearly price when it's offered", () => {
    expect(billingLine("$25", "$250")).toContain("$25 every month, or $250 every year");
  });
  it("doesn't promise a renewal to someone who cancelled", () => {
    expect(renewalLine("membership", "January 28, 2027")).toContain("unless you've cancelled");
  });
});
