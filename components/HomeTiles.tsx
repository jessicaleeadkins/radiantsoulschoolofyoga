import Link from "next/link";
import { formatHours } from "@/lib/hours";
import { mainButton, secondaryButton } from "@/components/ui";
import { INFO_FORM_URL, RADIANCE_URL } from "@/lib/site";
import type { Level } from "@/lib/levels";
import { AnnouncementCard, type Announcement } from "@/components/AnnouncementCard";

const TRAINEE_TILES = [
  { label: "My Training", href: "/app/training" },
  { label: "My Assignments", href: "/app/assignments" },
  { label: "My Hours", href: "/app/hours" },
  { label: "Class Library", href: "/app/library" },
  { label: "Community", href: "/app/community" },
  { label: "Book a Check-in", href: "/app/check-in" },
];
// Free accounts and members: classes, workshops and the library. Hours and practice logs belong to the trainings.
const MEMBER_TILES = [
  { label: "Live Classes", href: "/app/classes" },
  { label: "Workshops", href: "/app/workshops" },
  { label: "Class Library", href: "/app/library" },
  { label: "Community", href: "/app/community" },
];

export function HomeTiles({
  level,
  firstName,
  nextUp,
  totalMinutes,
  requiredMinutes,
  announcement = null,
}: {
  level: Level;
  firstName: string | null;
  nextUp: string | null;
  totalMinutes: number;
  requiredMinutes: number;
  announcement?: Announcement | null;
}) {
  const isTrainee = level === "trainee";
  const tiles = isTrainee ? TRAINEE_TILES : MEMBER_TILES;
  const invite = level === "free" || level === "member";

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold text-brand">{firstName ? `Welcome, ${firstName}` : "Welcome"}</h1>
      {nextUp && <p>Next up: {nextUp}</p>}
      {announcement && <AnnouncementCard a={announcement} />}

      {isTrainee && (
        <section aria-label="Your hours" className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-xl font-semibold">
            {formatHours(totalMinutes)} of {Math.round(requiredMinutes / 60)} hours
          </p>
          <Link href="/app/hours" className={mainButton}>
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

      {invite && (
        <section aria-labelledby="invite-heading" className="flex flex-col gap-3 rounded-2xl bg-brand p-6 text-white">
          <h2 id="invite-heading" className="text-2xl font-semibold">
            Ready to teach?
          </h2>
          <p>
            Radiance, our 200-hour yoga teacher training, takes the practice you love off the mat and into your life
            and your teaching. It&rsquo;s Yoga Alliance registered, and your classes here are a beautiful start.
          </p>
          <div className="flex flex-wrap gap-3">
            <a href={RADIANCE_URL} className={`${mainButton} bg-accent hover:bg-sand hover:text-ink`}>
              See the 200-hour training
            </a>
            <a href={INFO_FORM_URL} className={`${secondaryButton} border-white text-white hover:bg-white/10`}>
              Ask a question
            </a>
          </div>
        </section>
      )}
    </div>
  );
}
