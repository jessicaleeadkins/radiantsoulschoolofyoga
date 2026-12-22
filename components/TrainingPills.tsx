import Link from "next/link";
import type { Training } from "@/lib/trainings";

/** A row of links to switch between trainings on a teacher page, e.g. /teach/content?program=200HR. */
export function TrainingPills({
  trainings,
  current,
  href,
  label = "Training",
  short = false,
}: {
  trainings: Training[];
  current: string | null;
  href: (code: string) => string;
  label?: string;
  short?: boolean;
}) {
  if (trainings.length < 2) return null;
  return (
    <nav aria-label={label}>
      <ul className="inline-flex flex-wrap gap-1 rounded-3xl bg-sand-light p-1 text-sm">
        {trainings.map((t) => (
          <li key={t.code}>
            <Link
              href={href(t.code)}
              aria-current={t.code === current ? "page" : undefined}
              className={`block min-h-10 rounded-full px-4 py-2 ${t.code === current ? "bg-white font-medium text-brand shadow-sm" : "text-ink/70 hover:text-brand"}`}
            >
              {short ? t.shortName : t.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
