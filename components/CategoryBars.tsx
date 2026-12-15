import type { CategoryProgress } from "@/lib/hours";
import { formatHours } from "@/lib/hours";
import { ProgressBar } from "@/components/ProgressBar";

/** Yoga Alliance categories as thin bars: one short line each, so the whole set fits on a phone screen. */
export function CategoryBars({ categories }: { categories: CategoryProgress[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {categories.map((c) => (
        <li key={c.categoryId} className="flex flex-col gap-1">
          <p className="flex justify-between gap-3 text-sm">
            <span className="font-medium">{c.name}</span>
            <span className="shrink-0 text-ink/70">
              {formatHours(c.minutes)} / {formatHours(c.minMinutes)} h
            </span>
          </p>
          <ProgressBar done={Math.min(c.minutes, c.minMinutes)} total={c.minMinutes} label={`${c.name} hours`} />
        </li>
      ))}
    </ul>
  );
}
