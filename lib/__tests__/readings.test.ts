import { groupReadings, safeLink } from "@/lib/readings";

const r = (title: string, kind: string, sort = 0) => ({ id: title, title, author: null, url: null, kind, programs: ["200HR"], module_id: null, note: null, sort });

describe("groupReadings", () => {
  it("puts the manual first, then required, then recommended, each in its set order", () => {
    const groups = groupReadings([r("Yoga Sutras", "recommended"), r("Light on Yoga", "required", 2), r("Anatomy", "required", 1), r("Manual", "manual")]);
    expect(groups.map((g) => g.label)).toEqual(["Student manual", "Required reading", "Recommended reading"]);
    expect(groups.at(1)!.items.map((i) => i.title)).toEqual(["Anatomy", "Light on Yoga"]);
  });
  it("leaves out empty groups", () => {
    expect(groupReadings([r("Only one", "recommended")]).map((g) => g.kind)).toEqual(["recommended"]);
  });
});

describe("safeLink", () => {
  it("keeps web links and refuses anything else", () => {
    expect(safeLink(" https://drive.google.com/file/d/abc ")).toBe("https://drive.google.com/file/d/abc");
    expect(safeLink("javascript:alert(1)")).toBeNull();
    expect(safeLink("not a link")).toBeNull();
    expect(safeLink("")).toBeNull();
  });
});
