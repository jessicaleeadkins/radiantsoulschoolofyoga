import { formEncode, dollars, cents } from "@/lib/stripe-form";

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
