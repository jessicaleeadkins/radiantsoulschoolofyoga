// Yoga Alliance hour totals. Pure: no I/O. Minutes in, minutes out.

export type CategoryProgress = {
  categoryId: string;
  name: string;
  minutes: number;
  minMinutes: number;
  percent: number;
};

export type HoursInput = {
  program: "200HR" | "300HR";
  categories: { id: string; program: string; name: string; min_minutes: number; sort: number }[];
  blocks: { id: string; minutes: number }[];
  blockCategories: { block_id: string; program: string; category_id: string }[];
  attendedBlockIds: string[];
  logs: { program: string; minutes: number; category_id: string | null; status: string }[];
};

export function computeHours(input: HoursInput): { categories: CategoryProgress[]; totalMinutes: number } {
  const { program } = input;
  const categories = input.categories
    .filter((c) => c.program === program)
    .sort((a, b) => a.sort - b.sort);

  const minutesByCategory = new Map<string, number>(categories.map((c) => [c.id, 0]));
  const add = (categoryId: string | null, minutes: number) => {
    if (categoryId === null || !minutesByCategory.has(categoryId)) return;
    minutesByCategory.set(categoryId, minutesByCategory.get(categoryId)! + minutes);
  };

  // Each block has at most one category per program (unique (block_id, program)).
  const categoryOfBlock = new Map<string, string>();
  for (const bc of input.blockCategories) {
    if (bc.program === program) categoryOfBlock.set(bc.block_id, bc.category_id);
  }
  const blockMinutes = new Map(input.blocks.map((b) => [b.id, b.minutes]));

  for (const blockId of new Set(input.attendedBlockIds)) {
    const categoryId = categoryOfBlock.get(blockId);
    const minutes = blockMinutes.get(blockId);
    if (categoryId === undefined || minutes === undefined) continue;
    add(categoryId, minutes);
  }

  for (const log of input.logs) {
    if (log.program === program && log.status === "approved") add(log.category_id, log.minutes);
  }

  const progress = categories.map((c) => {
    const minutes = minutesByCategory.get(c.id)!;
    const percent = c.min_minutes > 0 ? Math.min(100, (minutes / c.min_minutes) * 100) : 100;
    return { categoryId: c.id, name: c.name, minutes, minMinutes: c.min_minutes, percent };
  });

  return { categories: progress, totalMinutes: progress.reduce((sum, c) => sum + c.minutes, 0) };
}

/** 5130 -> "85.5" */
export function formatHours(minutes: number): string {
  return (Math.round((minutes / 60) * 10) / 10).toFixed(1);
}

/** Credits from passed readings and essays count like approved logs. */
export function creditLogs(credits: { program: string; minutes: number; category_id: string }[]) {
  return credits.map((c) => ({ program: c.program, minutes: c.minutes, category_id: c.category_id, status: "approved" }));
}

/** What a student reads for each practice-log status. */
export const LOG_STATUS_LABEL: Record<string, string> = {
  pending: "Waiting for a teacher",
  approved: "Confirmed",
  rejected: "Not counted",
};
