import Link from "next/link";
import { getSections, requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { audienceFor, guideFor, guideProgress } from "@/lib/guide";
import { loadGuideSeen } from "@/lib/guide-data";
import { HideGuide } from "@/app/app/guide/GuideButtons";
import { Icon } from "@/components/Icon";

/** Getting started, kept small: how far along you are and the next thing to try, one tap away. Gone once done or hidden. */
export async function GuideCard() {
  const me = await requireProfile();
  if (me.guide_hidden) return null;
  const [sections, supabase] = await Promise.all([getSections(), createServerClient()]);
  const audience = audienceFor(me.role, me.level);
  const items = guideFor(audience, { sections, admin: me.role === "admin", free: me.level === "free" });
  const seen = await loadGuideSeen(supabase, me, audience);
  const { rows, done, next } = guideProgress(items, seen, me.guide_done);
  if (!next) return null;

  return (
    <section aria-label="Getting started" className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-sand-light">
      <Link href={`/app/guide#${next.key}`} className="flex min-w-0 flex-1 items-center gap-3">
        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand-light text-xs font-medium text-brand">
          {done}/{rows.length}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium uppercase tracking-wider text-accent">Getting started</span>
          <span className="block truncate font-medium text-ink">Next: {next.title}</span>
        </span>
        <Icon name="chevron" className="h-5 w-5 shrink-0 text-brand" />
      </Link>
      <HideGuide hidden={false} compact />
    </section>
  );
}
