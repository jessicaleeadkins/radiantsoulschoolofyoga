import Link from "next/link";
import { formatHours } from "@/lib/hours";
import { mainButton } from "@/components/ui";
import type { Level } from "@/lib/levels";

const TRAINEE_TILES = [
  { label: "My Training", href: "/app/training" },
  { label: "My Hours", href: "/app/hours" },
  { label: "Community", href: "/app/community" },
  { label: "Book a Check-in", href: "/app/check-in" },
];
const MEMBER_TILES = [
  { label: "Live Classes", href: "/app/classes" },
  { label: "Library", href: "/app/library" },
  { label: "Community", href: "/app/community" },
  { label: "Book a Check-in", href: "/app/check-in" },
];

export function HomeTiles({
  level,
  firstName,
  nextUp,
  totalMinutes,
  requiredMinutes,
}: {
  level: Level;
  firstName: string | null;
  nextUp: string | null;
  totalMinutes: number;
  requiredMinutes: number;
}) {
  const isTrainee = level === "trainee";
  const tiles = isTrainee ? TRAINEE_TILES : MEMBER_TILES;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold text-brand">{firstName ? `Welcome, ${firstName}` : "Welcome"}</h1>
      {nextUp && <p>Next up: {nextUp}</p>}

      {isTrainee && (
        <section aria-label="Your hours" className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-xl font-semibold">
            {formatHours(totalMinutes)} of {Math.round(requiredMinutes / 60)} hours
          </p>
          <Link href="/app/log" className={mainButton}>
            Log practice
          </Link>
        </section>
      )}

      <nav aria-label="Sections">
        <ul className="grid grid-cols-2 gap-4">
          {tiles.map((tile) => (
            <li key={tile.href}>
              <Link
                href={tile.href}
                className="flex min-h-28 items-center justify-center rounded-2xl bg-sand p-4 text-center text-lg font-semibold text-ink hover:bg-brand hover:text-white"
              >
                {tile.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
