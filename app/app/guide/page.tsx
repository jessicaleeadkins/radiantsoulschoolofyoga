import Link from "next/link";
import { getSections, requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { TIPS, audienceFor, guideFor, guideProgress } from "@/lib/guide";
import { loadGuideSeen } from "@/lib/guide-data";
import { HideGuide, MarkDone, ReplayTour } from "./GuideButtons";
import { Icon } from "@/components/Icon";
import { card, muted, pageTitle, secondaryButton, sectionTitle } from "@/components/ui";

export const metadata = { title: "Getting started" };

/** Every Getting started item with its how-to, ticked off as the person goes, plus tips. */
export default async function GuidePage() {
  const me = await requireProfile();
  const [sections, supabase] = await Promise.all([getSections(), createServerClient()]);
  const audience = audienceFor(me.role, me.level);
  const items = guideFor(audience, { sections, admin: me.role === "admin", free: me.level === "free" });
  const seen = await loadGuideSeen(supabase, me, audience);
  const { rows, done, next } = guideProgress(items, seen, me.guide_done);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className={pageTitle}>Getting started</h1>
        <p className={muted}>
          {next ? `${done} of ${rows.length} done. Each one ticks off when you do it, or mark it done yourself.` : "All done. Come back any time for a refresher."}
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-sand-light" aria-hidden="true">
          <div className="h-full rounded-full bg-teal" style={{ width: `${Math.round((done / Math.max(rows.length, 1)) * 100)}%` }} />
        </div>
      </div>

      <ol className="flex flex-col gap-3">
        {rows.map((r, n) => (
          <li key={r.key} id={r.key} className="scroll-mt-24">
            <details open={r.key === next?.key} className={`${card} group`}>
              <summary className="flex cursor-pointer list-none items-center gap-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-medium ${r.done ? "bg-teal text-white" : "bg-sand-light text-brand"}`}
                  aria-hidden="true"
                >
                  {r.done ? <Icon name="check" className="h-4 w-4" /> : n + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block font-medium ${r.done ? "text-ink/60" : "text-ink"}`}>{r.title}</span>
                  <span className="sr-only">{r.done ? "Done" : "Not done yet"}</span>
                  <span className="block text-sm text-ink/60">{r.why}</span>
                </span>
                <Icon name="chevron" className="h-4 w-4 shrink-0 text-ink/40 transition-transform group-open:rotate-90" />
              </summary>
              <ol className="mt-4 flex list-decimal flex-col gap-2 pl-6">
                {r.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <Link href={r.href} className={secondaryButton}>
                  {r.cta}
                </Link>
                <MarkDone itemKey={r.key} done={r.done} byHand={me.guide_done.includes(r.key) && !seen[r.key]} />
              </div>
            </details>
          </li>
        ))}
      </ol>

      <section className={`${card} flex flex-col gap-2`} aria-labelledby="tips">
        <h2 id="tips" className={sectionTitle}>
          Tips
        </h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {TIPS[audience].map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap items-center gap-5">
        <ReplayTour />
        <HideGuide hidden={me.guide_hidden} />
        <Link href="/app/help" className="text-sm font-medium text-brand underline underline-offset-4">
          Help
        </Link>
      </div>
    </div>
  );
}
