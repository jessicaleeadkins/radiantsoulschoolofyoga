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
  url: string;
  description: string | null;
  duration_minutes: number | null;
  style: string | null;
};

/** A library class: the video's still with a play mark and its length, then the style, title and a short summary. */
export function ClassCard({ c }: { c: Props }) {
  const thumb = youtubeThumbnail(c.url);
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
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-brand group-hover:bg-accent group-hover:text-white">
            <Icon name="play" className="h-7 w-7" />
          </span>
        </span>
        {length && (
          <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-ink/75 px-2 py-0.5 text-xs text-white">
            <Icon name="clock" className="h-3.5 w-3.5" />
            {length}
          </span>
        )}
      </span>
      <span className="flex flex-1 flex-col gap-1 p-4">
        {c.style && (
          <span className="flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-accent">
            <Icon name="leaf" className="h-3.5 w-3.5" />
            {c.style}
          </span>
        )}
        <span className="font-medium text-brand">{c.title}</span>
        {c.description && <span className="line-clamp-2 text-sm text-ink/70">{c.description}</span>}
      </span>
    </Link>
  );
}
