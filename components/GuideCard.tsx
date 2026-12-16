import Link from "next/link";
import { getSections, requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { audienceFor, guideFor, guideProgress } from "@/lib/guide";
import { loadGuideSeen } from "@/lib/guide-data";
import { HideGuide } from "@/app/app/guide/GuideButtons";
import { card, eyebrow, mainButton, muted } from "@/components/ui";

/** Getting started on Home: how far along you are and the next thing to try. Gone once done or hidden. */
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
    <section className={`${card} flex flex-col gap-3`} aria-labelledby="guide-card-title">
      <div className="flex items-baseline justify-between gap-3">
        <p className={eyebrow}>Getting started</p>
        <p className="text-sm text-ink/60">
          {done} of {rows.length} done
        </p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-sand-light" aria-hidden="true">
        <div className="h-full rounded-full bg-teal" style={{ width: `${Math.round((done / rows.length) * 100)}%` }} />
      </div>
      <div>
        <h2 id="guide-card-title" className="text-lg font-medium text-brand">
          Next: {next.title}
        </h2>
        <p className={muted}>{next.why}</p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Link href={`/app/guide#${next.key}`} className={mainButton}>
          Show me how
        </Link>
        <Link href="/app/guide" className="text-sm font-medium text-brand underline underline-offset-4">
          See the whole list
        </Link>
        <HideGuide hidden={false} />
      </div>
    </section>
  );
}
