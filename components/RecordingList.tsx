import Link from "next/link";
import { Icon } from "@/components/Icon";
import { lengthLabel, type Recording } from "@/lib/recordings";

const STATUS: Record<string, string> = { pending: "Watched · hours waiting to be confirmed", approved: "Watched · hours confirmed", rejected: "Watched" };

const fmt = (d: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

/** Recorded lectures as a list of cards, each with its length and whether you've watched it. */
export function RecordingList({ items, watched = {} }: { items: Recording[]; watched?: Record<string, string> }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((r) => (
        <li key={r.id}>
          <Link href={`/app/recordings/${r.id}`} className="flex items-center gap-3 rounded-2xl border border-sand bg-white p-4 hover:bg-sand-light">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
              <Icon name="play" className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-brand">{r.title}</span>
              <span className="text-sm text-ink/60">
                {lengthLabel(r.minutes)}
                {r.recordedOn ? ` · recorded ${fmt(r.recordedOn)}` : ""}
                {watched[r.id] ? ` · ${STATUS[watched[r.id]] ?? "Watched"}` : ""}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
