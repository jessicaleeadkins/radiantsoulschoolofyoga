import { describe, it, expect } from "vitest";
import { computeHours, formatHours } from "../hours";

const categories = [
  { id: "c200-b", program: "200HR", name: "Anatomy", min_minutes: 1800, sort: 2 },
  { id: "c200-a", program: "200HR", name: "Techniques", min_minutes: 4500, sort: 1 },
  { id: "c300-a", program: "300HR", name: "Techniques 300", min_minutes: 3000, sort: 1 },
];
const blocks = [
  { id: "b1", minutes: 90 },
  { id: "b2", minutes: 120 },
];

function base() {
  return {
    program: "200HR" as const,
    categories,
    blocks,
    blockCategories: [{ block_id: "b1", program: "200HR", category_id: "c200-a" }],
    attendedBlockIds: ["b1"],
    logs: [] as { program: string; minutes: number; category_id: string | null; status: string }[],
  };
}

const byId = (r: ReturnType<typeof computeHours>, id: string) => r.categories.find((c) => c.categoryId === id)!;

describe("computeHours", () => {
  it("counts an attended block once in its category for the program", () => {
    const r = computeHours({ ...base(), attendedBlockIds: ["b1", "b1"] });
    expect(byId(r, "c200-a").minutes).toBe(90);
    expect(byId(r, "c200-b").minutes).toBe(0);
    expect(r.totalMinutes).toBe(90);
  });

  it("a shared block tagged in both programs counts once for each student's own program only", () => {
    const blockCategories = [
      { block_id: "b1", program: "200HR", category_id: "c200-a" },
      { block_id: "b1", program: "300HR", category_id: "c300-a" },
    ];
    const r200 = computeHours({ ...base(), blockCategories });
    const r300 = computeHours({ ...base(), program: "300HR", blockCategories });
    expect(r200.totalMinutes).toBe(90);
    expect(r200.categories.map((c) => c.categoryId)).toEqual(["c200-a", "c200-b"]);
    expect(r300.totalMinutes).toBe(90);
    expect(r300.categories.map((c) => c.categoryId)).toEqual(["c300-a"]);
  });

  it("ignores pending and rejected logs", () => {
    const r = computeHours({
      ...base(),
      attendedBlockIds: [],
      logs: [
        { program: "200HR", minutes: 60, category_id: "c200-b", status: "pending" },
        { program: "200HR", minutes: 45, category_id: "c200-b", status: "rejected" },
      ],
    });
    expect(r.totalMinutes).toBe(0);
  });

  it("adds approved logs to their category", () => {
    const r = computeHours({
      ...base(),
      logs: [{ program: "200HR", minutes: 60, category_id: "c200-b", status: "approved" }],
    });
    expect(byId(r, "c200-b").minutes).toBe(60);
    expect(r.totalMinutes).toBe(150);
  });

  it("only counts blocks and logs for the requested program", () => {
    // A 200HR graduate starting the 300HR: 200HR history must not fill 300HR rings.
    const r = computeHours({
      ...base(),
      program: "300HR",
      blockCategories: [{ block_id: "b1", program: "200HR", category_id: "c200-a" }],
      logs: [
        { program: "200HR", minutes: 60, category_id: "c200-a", status: "approved" },
        { program: "300HR", minutes: 30, category_id: "c300-a", status: "approved" },
      ],
    });
    expect(r.totalMinutes).toBe(30);
    expect(byId(r, "c300-a").minutes).toBe(30);
  });

  it("recomputes when a block's category changes", () => {
    const before = computeHours(base());
    const after = computeHours({
      ...base(),
      blockCategories: [{ block_id: "b1", program: "200HR", category_id: "c200-b" }],
    });
    expect(byId(before, "c200-a").minutes).toBe(90);
    expect(byId(after, "c200-a").minutes).toBe(0);
    expect(byId(after, "c200-b").minutes).toBe(90);
    expect(after.totalMinutes).toBe(before.totalMinutes);
  });

  it("percent caps at 100", () => {
    const r = computeHours({
      ...base(),
      logs: [{ program: "200HR", minutes: 600, category_id: "c200-b", status: "approved" }].concat(
        Array(3).fill({ program: "200HR", minutes: 600, category_id: "c200-b", status: "approved" }),
      ),
    });
    expect(byId(r, "c200-b").minutes).toBe(2400);
    expect(byId(r, "c200-b").percent).toBe(100);
    expect(byId(r, "c200-a").percent).toBe(2);
  });

  it("categories come back in sort order, including ones with 0 minutes", () => {
    const r = computeHours({ ...base(), attendedBlockIds: [] });
    expect(r.categories).toEqual([
      { categoryId: "c200-a", name: "Techniques", minutes: 0, minMinutes: 4500, percent: 0 },
      { categoryId: "c200-b", name: "Anatomy", minutes: 0, minMinutes: 1800, percent: 0 },
    ]);
  });

  it("ignores attended blocks with no category for the program", () => {
    const r = computeHours({ ...base(), attendedBlockIds: ["b1", "b2"] });
    expect(r.totalMinutes).toBe(90);
  });
});

describe("formatHours", () => {
  it('formatHours(5130) === "85.5", formatHours(0) === "0.0"', () => {
    expect(formatHours(5130)).toBe("85.5");
    expect(formatHours(0)).toBe("0.0");
  });
});
