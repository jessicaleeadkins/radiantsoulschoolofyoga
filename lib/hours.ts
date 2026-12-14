// Yoga Alliance hour totals. Pure: no I/O. All amounts are whole minutes.

export type Program = "200HR" | "300HR";

export type CategoryProgress = {
  categoryId: string;
  name: string;
  minutes: number;
  minMinutes: number;
  percent: number;
};

export type HoursInput = {
  program: Program;
  categories: { id: string; program: string; name: string; min_minutes: number; sort: number }[];
  blocks: { id: string; minutes: number }[];
  blockCategories: { block_id: string; program: string; category_id: string }[];
  attendedBlockIds: string[];
  logs: { program: string; minutes: number; category_id: string | null; status: string }[];
};

/**
 * Sums attended session blocks and approved practice logs into the program's YA categories.
 * A block counts in exactly one category per program (block_categories is unique per block+program),
 * attending the same block twice counts once, and anything tagged for another program is ignored.
 */
export function computeHours(input: HoursInput): { categories: CategoryProgress[]; totalMinutes: number } {
  const programCategories = input.categories
    .filter((c) => c.program === input.program)
    .sort((a, b) => a.sort - b.sort);

  const minutesByCategory = new Map<string, number>(programCategories.map((c) => [c.id, 0]));
  const add = (categoryId: string | null, minutes: number) => {
    if (categoryId === null || !minutesByCategory.has(categoryId)) return;
    minutesByCategory.set(categoryId, minutesByCategory.get(categoryId)! + minutes);
  };

  const categoryForBlock = new Map<string, string>();
  for (const bc of input.blockCategories) {
    if (bc.program === input.program) categoryForBlock.set(bc.block_id, bc.category_id);
  }
  const blockMinutes = new Map(input.blocks.map((b) => [b.id, b.minutes]));

  for (const blockId of new Set(input.attendedBlockIds)) {
    const categoryId = categoryForBlock.get(blockId);
    const minutes = blockMinutes.get(blockId);
    if (categoryId === undefined || minutes === undefined) continue;
    add(categoryId, minutes);
  }

  for (const log of input.logs) {
    if (log.program !== input.program || log.status !== "approved") continue;
    add(log.category_id, log.minutes);
  }

  const categories = programCategories.map((c) => {
    const minutes = minutesByCategory.get(c.id)!;
    const percent = c.min_minutes <= 0 ? 100 : Math.min(100, Math.round((minutes / c.min_minutes) * 100));
    return { categoryId: c.id, name: c.name, minutes, minMinutes: c.min_minutes, percent };
  });
  const totalMinutes = categories.reduce((sum, c) => sum + c.minutes, 0);
  return { categories, totalMinutes };
}

/** Whole minutes shown as hours with one decimal: 5130 -> "85.5". */
export function formatHours(minutes: number): string {
  return (Math.round(minutes / 6) / 10).toFixed(1);
}
