import Link from "next/link";
import { formatHours } from "@/lib/hours";
import type { Level } from "@/lib/levels";

type Props = {
  level: Level;
  firstName: string | null;
  nextUp: string | null;
  totalMinutes: number;
  requiredMinutes: number;
  isStaff?: boolean;
};

type Tile = { href: string; title: string; detail?: string };

export default function HomeTiles({ level, firstName, nextUp, totalMinutes, requiredMinutes, isStaff = false }: Props) {
  const isTrainee = level === "trainee";
  const hoursLine = `${formatHours(totalMinutes)} of ${Math.round(requiredMinutes / 60)} hours`;

  const tiles: Tile[] = isTrainee
    ? [
        { href: "/app/training", title: "My Training" },
        { href: "/app/hours", title: "My Hours", detail: hoursLine },
        { href: "/app/community", title: "Community" },
        { href: "/app/check-in", title: "Book a Check-in" },
      ]
    : [
        { href: "/app/live", title: "Live Classes" },
        { href: "/app/library", title: "Library" },
        { href: "/app/community", title: "Community" },
        { href: "/app/check-in", title: "Book a Check-in" },
      ];

  return (
    <section className="flex flex-col gap-6">
      {isStaff && (
        <Link href="/teach" className="self-end text-brand underline">
          Teacher view
        </Link>
      )}
      <div>
        <h1 className="text-3xl font-semibold text-brand-dark">{firstName ? `Welcome, ${firstName}` : "Welcome"}</h1>
        {nextUp && <p className="mt-2 text-stone-600">Next up: {nextUp}</p>}
      </div>

      <ul className="grid grid-cols-2 gap-3">
        {tiles.map((tile) => (
          <li key={tile.href}>
            <Link
              href={tile.href}
              className="flex min-h-[120px] flex-col justify-between rounded-2xl border border-stone-200 bg-brand-light p-4 hover:border-brand"
            >
              <span className="text-lg font-semibold">{tile.title}</span>
              {tile.detail && <span className="text-base text-stone-700">{tile.detail}</span>}
            </Link>
          </li>
        ))}
      </ul>

      {isTrainee && (
        <Link href="/app/log" className="btn-primary">
          Log practice
        </Link>
      )}
    </section>
  );
}
