import { formEncode, dollars, cents } from "@/lib/stripe-form";
import { keyProblem } from "@/lib/stripe-form";

describe("formEncode", () => {
  it("writes nested objects and lists the way Stripe reads them", () => {
    expect(
      formEncode({
        mode: "payment",
        line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: 1200, product_data: { name: "Class" } } }],
        metadata: { user_id: "u1" },
        skip: undefined,
      }),
    ).toBe(
      "mode=payment&line_items%5B0%5D%5Bquantity%5D=1&line_items%5B0%5D%5Bprice_data%5D%5Bcurrency%5D=usd" +
        "&line_items%5B0%5D%5Bprice_data%5D%5Bunit_amount%5D=1200&line_items%5B0%5D%5Bprice_data%5D%5Bproduct_data%5D%5Bname%5D=Class" +
        "&metadata%5Buser_id%5D=u1",
    );
  });
  it("writes true and false as words", () => {
    expect(formEncode({ enabled: true, off: false })).toBe("enabled=true&off=false");
  });
});

describe("dollars and cents", () => {
  it("shows cents as dollars", () => {
    expect(dollars(2500)).toBe("$25");
    expect(dollars(1250)).toBe("$12.50");
    expect(dollars(280000)).toBe("$2,800");
  });
  it("reads a dollar amount typed by a person", () => {
    expect(cents("25")).toBe(2500);
    expect(cents("$2,800.50")).toBe(280050);
    expect(cents("")).toBeNull();
    expect(cents("abc")).toBeNull();
  });
});

import { listPrice, payOptions, chosenAmount } from "@/lib/stripe-form";

describe("class prices", () => {
  const settings = { class_cents: 1200, workshop_cents: 3500 };
  it("uses the class's own price, or the default for its kind", () => {
    expect(listPrice({ kind: "class", price_cents: null }, settings)).toBe(1200);
    expect(listPrice({ kind: "workshop", price_cents: null }, settings)).toBe(3500);
    expect(listPrice({ kind: "class", price_cents: 2000 }, settings)).toBe(2000);
  });
  it("offers the price and two pay-it-forward amounts", () => {
    expect(payOptions(1200)).toEqual([1200, 1700, 2200]);
  });
  it("takes any amount at or above the price", () => {
    expect(chosenAmount(1500, 1200)).toBe(1500);
    expect(chosenAmount(1000, 1200)).toBeNull();
    expect(chosenAmount(500000, 1200)).toBeNull();
    expect(chosenAmount(Number.NaN, 1200)).toBeNull();
  });
});

import { tuition } from "@/lib/stripe-form";

describe("tuition", () => {
  const s = { ytt200_full_cents: 280000, ytt200_deposit_cents: 50000, ytt200_plan_months: 6, ytt300_full_cents: null, ytt300_deposit_cents: null, ytt300_plan_months: null };
  it("lists what each payment option costs", () => {
    expect(tuition(s, "200HR")).toEqual({ full: 280000, deposit: 50000, balance: 230000, months: 6, monthly: 46667 });
  });
  it("is closed until a full price is set", () => {
    expect(tuition(s, "300HR")).toBeNull();
  });
});

describe("keyProblem", () => {
  it("accepts secret and restricted keys", () => {
    expect(keyProblem("sk_test_abc")).toBeNull();
    expect(keyProblem("sk_live_abc")).toBeNull();
    expect(keyProblem("rk_live_abc")).toBeNull();
  });
  it("explains a missing key", () => {
    expect(keyProblem(undefined)).toContain("STRIPE_SECRET_KEY");
    expect(keyProblem("  ")).toContain("STRIPE_SECRET_KEY");
  });
  it("catches the publishable key pasted in by mistake", () => {
    expect(keyProblem("pk_test_abc")).toContain("publishable key");
    expect(keyProblem("pk_live_abc")).toContain("sk_live_");
  });
  it("catches anything else", () => {
    expect(keyProblem("whsec_abc")).toContain("doesn't look like");
  });
});
