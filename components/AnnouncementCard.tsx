import { card } from "@/components/ui";

export type Announcement = { id: string; title: string; body: string; link_url: string | null; created_at: string };

function postedOn(iso: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" }).format(new Date(iso));
}

export function AnnouncementCard({ a, headingLevel = "h2" }: { a: Announcement; headingLevel?: "h2" | "h3" }) {
  const H = headingLevel;
  return (
    <article className={`${card} flex flex-col gap-2 border-l-4 border-accent`}>
      <p className="text-sm text-ink/70">Announcement · {postedOn(a.created_at)}</p>
      <H className="text-xl font-semibold text-brand">{a.title}</H>
      <p className="whitespace-pre-line">{a.body}</p>
      {a.link_url && (
        <a href={a.link_url} className="self-start font-medium text-brand underline underline-offset-4">
          Learn more
        </a>
      )}
    </article>
  );
}
