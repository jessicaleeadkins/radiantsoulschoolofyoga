import { activeSpecial, classSale, easternToday, tuitionQuote, type PricingSettings } from "@/lib/pricing";

const base: PricingSettings = {
  ytt200_full_cents: 300000,
  ytt200_deposit_cents: 50000,
  ytt200_plan_months: 10,
  ytt300_full_cents: 400000,
  ytt300_deposit_cents: null,
  ytt300_plan_months: null,
  ytt200_pif_off_cents: 20000,
  ytt300_pif_off_cents: null,
  ytt200_early_on: true,
  ytt200_early_off_cents: 30000,
  ytt200_early_until: "2027-01-31",
  ytt300_early_on: false,
  ytt300_early_off_cents: null,
  ytt300_early_until: null,
  special_on: false,
  special_name: null,
  special_percent: null,
  special_until: null,
  special_tuition: true,
  special_classes: true,
};
const TODAY = "2027-01-15";

describe("easternToday", () => {
  it("uses New York's date, not UTC's", () => {
    expect(easternToday(new Date("2027-01-16T03:00:00Z"))).toBe("2027-01-15");
  });
});

describe("tuitionQuote", () => {
  it("takes the early bird and the pay-in-full discount", () => {
    const q = tuitionQuote(base, "200HR", "full", TODAY)!;
    expect(q.total).toBe(250000);
    expect(q.discounts).toEqual([
      { label: "Early bird", cents: 30000, until: "2027-01-31" },
      { label: "Paying in full", cents: 20000, until: null },
    ]);
  });
  it("leaves the pay-in-full discount off a deposit or plan, and works the plan from the total", () => {
    const q = tuitionQuote(base, "200HR", "plan", TODAY)!;
    expect(q.total).toBe(270000);
    expect(q.monthly).toBe(27000);
    expect(tuitionQuote(base, "200HR", "deposit", TODAY)!.balance).toBe(220000);
  });
  it("ends the early bird after its date", () => {
    expect(tuitionQuote(base, "200HR", "plan", "2027-02-01")!.total).toBe(300000);
  });
  it("uses the bigger of early bird and a special, never both", () => {
    const s = { ...base, special_on: true, special_name: "Winter special", special_percent: 15 };
    const q = tuitionQuote(s, "200HR", "plan", TODAY)!;
    expect(q.total).toBe(255000);
    expect(q.discounts.map((d) => d.label)).toEqual(["Winter special"]);
  });
  it("leaves tuition alone when the special is for classes only", () => {
    const s = { ...base, special_on: true, special_percent: 50, special_tuition: false };
    expect(tuitionQuote(s, "300HR", "full", TODAY)!.total).toBe(400000);
  });
  it("is closed with no full price", () => {
    expect(tuitionQuote({ ...base, ytt300_full_cents: null }, "300HR", "full", TODAY)).toBeNull();
  });
});

describe("activeSpecial and classSale", () => {
  const on = { ...base, special_on: true, special_name: "Spring special", special_percent: 20, special_until: "2027-01-20" };
  it("runs until the end of its last day", () => {
    expect(activeSpecial(on, "2027-01-20")).toEqual({ name: "Spring special", percent: 20, until: "2027-01-20" });
    expect(activeSpecial(on, "2027-01-21")).toBeNull();
    expect(activeSpecial({ ...on, special_on: false }, TODAY)).toBeNull();
  });
  it("takes the percent off a class, rounded to the cent", () => {
    expect(classSale(1200, on, TODAY)).toEqual({ price: 960, was: 1200, name: "Spring special" });
    expect(classSale(1200, { ...on, special_classes: false }, TODAY)).toEqual({ price: 1200, was: null, name: null });
  });
});

describe("members' tuition discount", () => {
  const off = { ...base, ytt200_early_on: false, special_on: false, member_ytt_percent: 15 };
  it("takes the members' percent off for members only", () => {
    expect(tuitionQuote(off, "200HR", "deposit", TODAY, true)!.discounts).toEqual([{ label: "Members' discount", cents: Math.round((off.ytt200_full_cents! * 15) / 100), until: null }]);
    expect(tuitionQuote(off, "200HR", "deposit", TODAY, false)!.discounts).toEqual([]);
  });
  it("doesn't add up with the early bird: the bigger one applies", () => {
    const both = { ...off, ytt200_early_on: true, ytt200_early_off_cents: 1, ytt200_early_until: null };
    expect(tuitionQuote(both, "200HR", "deposit", TODAY, true)!.discounts.map((d) => d.label)).toEqual(["Members' discount"]);
  });
});
