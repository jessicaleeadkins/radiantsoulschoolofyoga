import { computeHours, creditLogs, formatHours } from "@/lib/hours";

const categories = [
  { id: "c2", program: "200HR", name: "Anatomy & Physiology", min_minutes: 1800, sort: 2 },
  { id: "c1", program: "200HR", name: "Techniques", min_minutes: 4500, sort: 1 },
  { id: "c3", program: "200HR", name: "Electives", min_minutes: 900, sort: 3 },
  { id: "d1", program: "300HR", name: "Techniques", min_minutes: 3000, sort: 1 },
  { id: "d2", program: "300HR", name: "Anatomy & Physiology", min_minutes: 600, sort: 2 },
];
const blocks = [
  { id: "b1", minutes: 90 },
  { id: "b2", minutes: 60 },
  { id: "b3", minutes: 120 },
];

function base() {
  return {
    program: "200HR" as const,
    categories,
    blocks,
    blockCategories: [
      { block_id: "b1", program: "200HR", category_id: "c1" },
      { block_id: "b2", program: "200HR", category_id: "c2" },
    ],
    attendedBlockIds: ["b1", "b2"],
    logs: [] as { program: string; minutes: number; category_id: string | null; status: string }[],
  };
}

function minutesFor(result: ReturnType<typeof computeHours>, id: string) {
  return result.categories.find((c) => c.categoryId === id)?.minutes;
}

describe("computeHours", () => {
  it("counts an attended block once in its category for the program", () => {
    const input = base();
    input.attendedBlockIds = ["b1", "b1"];
    const r = computeHours(input);
    expect(minutesFor(r, "c1")).toBe(90);
    expect(r.totalMinutes).toBe(90);
  });

  it("a shared block tagged in both programs counts once for each student's own program only", () => {
    const input = base();
    input.blockCategories = [
      { block_id: "b1", program: "200HR", category_id: "c1" },
      { block_id: "b1", program: "300HR", category_id: "d2" },
    ];
    input.attendedBlockIds = ["b1"];
    const r200 = computeHours(input);
    expect(r200.totalMinutes).toBe(90);
    expect(minutesFor(r200, "c1")).toBe(90);
    const r300 = computeHours({ ...input, program: "300HR" });
    expect(r300.totalMinutes).toBe(90);
    expect(minutesFor(r300, "d2")).toBe(90);
    expect(minutesFor(r300, "d1")).toBe(0);
  });

  it("ignores pending and rejected logs", () => {
    const input = base();
    input.attendedBlockIds = [];
    input.logs = [
      { program: "200HR", minutes: 30, category_id: "c1", status: "pending" },
      { program: "200HR", minutes: 40, category_id: "c1", status: "rejected" },
    ];
    expect(computeHours(input).totalMinutes).toBe(0);
  });

  it("adds approved logs to their category", () => {
    const input = base();
    input.logs = [{ program: "200HR", minutes: 45, category_id: "c3", status: "approved" }];
    const r = computeHours(input);
    expect(minutesFor(r, "c3")).toBe(45);
    expect(r.totalMinutes).toBe(90 + 60 + 45);
  });

  it("only counts blocks and logs for the requested program", () => {
    const input = base();
    input.blockCategories = [
      { block_id: "b1", program: "200HR", category_id: "c1" },
      { block_id: "b3", program: "300HR", category_id: "d1" },
    ];
    input.attendedBlockIds = ["b1", "b3"];
    input.logs = [
      { program: "200HR", minutes: 50, category_id: "c1", status: "approved" },
      { program: "300HR", minutes: 20, category_id: "d1", status: "approved" },
    ];
    const r300 = computeHours({ ...input, program: "300HR" });
    expect(r300.totalMinutes).toBe(120 + 20);
    expect(r300.categories.map((c) => c.categoryId)).toEqual(["d1", "d2"]);
    expect(minutesFor(r300, "d1")).toBe(140);
  });

  it("recomputes when a block's category changes", () => {
    const before = computeHours(base());
    const input = base();
    input.blockCategories = [
      { block_id: "b1", program: "200HR", category_id: "c3" },
      { block_id: "b2", program: "200HR", category_id: "c2" },
    ];
    const after = computeHours(input);
    expect(minutesFor(before, "c1")).toBe(90);
    expect(minutesFor(after, "c1")).toBe(0);
    expect(minutesFor(after, "c3")).toBe(90);
    expect(after.totalMinutes).toBe(before.totalMinutes);
  });

  it("ignores attended blocks with no category for the program", () => {
    const input = base();
    input.attendedBlockIds = ["b1", "b2", "b3"];
    expect(computeHours(input).totalMinutes).toBe(150);
  });

  it("percent caps at 100", () => {
    const input = base();
    input.logs = [{ program: "200HR", minutes: 600, category_id: "c3", status: "approved" },
                  { program: "200HR", minutes: 600, category_id: "c3", status: "approved" }];
    const c3 = computeHours(input).categories.find((c) => c.categoryId === "c3")!;
    expect(c3.minutes).toBe(1200);
    expect(c3.percent).toBe(100);
    const c2 = computeHours(input).categories.find((c) => c.categoryId === "c2")!;
    expect(c2.percent).toBeCloseTo((60 / 1800) * 100);
  });

  it("categories come back in sort order, including ones with 0 minutes", () => {
    const r = computeHours(base());
    expect(r.categories.map((c) => [c.categoryId, c.minutes])).toEqual([
      ["c1", 90],
      ["c2", 60],
      ["c3", 0],
    ]);
    expect(r.categories[0]).toEqual({ categoryId: "c1", name: "Techniques", minutes: 90, minMinutes: 4500, percent: 2 });
  });
});

describe("formatHours", () => {
  it("shows hours with one decimal", () => {
    expect(formatHours(5130)).toBe("85.5");
    expect(formatHours(0)).toBe("0.0");
    expect(formatHours(5160)).toBe("86.0");
  });
});

describe("creditLogs", () => {
  it("turns passed-assignment credits into approved minutes in their category", () => {
    const input = base();
    input.attendedBlockIds = [];
    input.logs = creditLogs([
      { program: "200HR", minutes: 90, category_id: "c1" },
      { program: "300HR", minutes: 60, category_id: "d1" },
    ]);
    const r = computeHours(input);
    expect(r.totalMinutes).toBe(90);
    expect(r.categories.find((c) => c.categoryId === "c1")?.minutes).toBe(90);
  });
});
