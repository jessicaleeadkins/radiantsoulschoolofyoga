import type { CategoryProgress } from "@/lib/hours";
import { formatHours } from "@/lib/hours";

function Ring({ percent }: { percent: number }) {
  const r = 30;
  const circumference = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 72 72" className="h-16 w-16 shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="36" cy="36" r={r} fill="none" stroke="var(--color-sand)" strokeWidth="8" />
      <circle
        cx="36"
        cy="36"
        r={r}
        fill="none"
        stroke={percent >= 100 ? "var(--color-teal)" : "var(--color-accent)"}
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - percent / 100)}
      />
    </svg>
  );
}

export function HoursRings({ categories }: { categories: CategoryProgress[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {categories.map((c) => (
        <li key={c.categoryId} className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm">
          <Ring percent={c.percent} />
          <div>
            <p className="font-semibold">{c.name}</p>
            <p>
              {formatHours(c.minutes)} of {formatHours(c.minMinutes)} hours
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
