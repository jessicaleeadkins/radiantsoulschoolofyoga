import { labCategory, labLength } from "@/lib/labs";

const CATS = [
  { id: "a", program: "200HR", name: "Anatomy & Physiology", sort: 2 },
  { id: "t", program: "200HR", name: "Techniques, Training & Practice", sort: 1 },
  { id: "x", program: "CE1", name: "Course hours", sort: 1 },
];

describe("Asana Labs", () => {
  it("count toward Techniques, Training & Practice, or a training's first category", () => {
    expect(labCategory(CATS, "200HR")).toBe("t");
    expect(labCategory(CATS, "CE1")).toBe("x");
    expect(labCategory(CATS, "300HR")).toBeNull();
  });
  it("say how long they ran", () => {
    expect(labLength(45)).toBe("45 minutes");
    expect(labLength(60)).toBe("1 hour");
    expect(labLength(90)).toBe("1.5 hours");
  });
});
