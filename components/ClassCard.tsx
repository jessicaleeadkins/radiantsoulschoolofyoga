import Link from "next/link";
import { youtubeThumbnail } from "@/lib/embeds";
import { Icon } from "@/components/Icon";

export function lengthLabel(minutes: number | null): string | null {
  if (!minutes) return null;
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

type Props = {
  id: string;
  title: string;
  /** Left out for a video this person can't watch yet: its still would give the video away. */
  url?: string | null;
  description: string | null;
  duration_minutes: number | null;
  style: string | null;
};

/**
 * A library class: the video's still with a play mark and its length, then the style, title and a short summary.
 * A locked one shows a lock instead of a play mark; `badge` is a short note on the still, like "Until Thu 8:00 PM".
 */
export function ClassCard({ c, locked = false, badge = null }: { c: Props; locked?: boolean; badge?: string | null }) {
  const thumb = c.url && !locked ? youtubeThumbnail(c.url) : null;
  const length = lengthLabel(c.duration_minutes);
  return (
    <Link
      href={`/app/library/${c.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-sand-light hover:ring-2 hover:ring-accent"
    >
      <span className="relative block aspect-video bg-sand-light">
        {thumb && (
          // A plain image: YouTube's stills need no resizing, and the 16:9 box keeps the layout steady while they load.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        )}
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-brand group-hover:bg-accent group-hover:text-white">
            <Icon name={locked ? "lock" : "play"} className="h-5 w-5" />
          </span>
        </span>
        {badge && <span className="absolute left-1.5 top-1.5 rounded-full bg-teal px-2 py-0.5 text-[11px] text-white">{badge}</span>}
        {length && (
          <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded-full bg-ink/75 px-2 py-0.5 text-[11px] text-white">
            <Icon name="clock" className="h-3.5 w-3.5" />
            {length}
          </span>
        )}
      </span>
      <span className="flex flex-1 flex-col gap-0.5 p-3">
        {c.style && (
          <span className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-accent">
            <Icon name="leaf" className="h-3 w-3" />
            {c.style}
          </span>
        )}
        <span className="text-sm font-medium leading-snug text-brand">
          {locked && <span className="sr-only">Locked: </span>}
          {c.title}
        </span>
        {c.description && <span className="line-clamp-2 text-xs leading-snug text-ink/70">{c.description}</span>}
      </span>
    </Link>
  );
}
