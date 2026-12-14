import { formatHours, type CategoryProgress } from "@/lib/hours";

function Ring({ percent }: { percent: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0" aria-hidden="true">
      <circle cx="32" cy="32" r={r} fill="none" stroke="#e7e5e4" strokeWidth="8" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke="#7a4e8c"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={`${(percent / 100) * c} ${c}`}
        transform="rotate(-90 32 32)"
      />
    </svg>
  );
}

export default function HoursRings({ categories }: { categories: CategoryProgress[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {categories.map((cat) => (
        <li key={cat.categoryId} className="flex items-center gap-4 rounded-2xl border border-stone-200 p-3">
          <Ring percent={cat.percent} />
          <div>
            <p className="font-semibold">{cat.name}</p>
            <p className="text-stone-700">
              {formatHours(cat.minutes)} of {formatHours(cat.minMinutes)} hours
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
