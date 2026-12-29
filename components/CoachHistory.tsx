import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { modeLabel } from "@/lib/coach";
import { AREAS_FROM, HISTORY_PAGE, TREND_COUNT, areasFrom, historyHref, trendChange, type Area } from "@/lib/coach-history";
import { card, cardFlush, muted, secondaryButton, sectionTitle } from "@/components/ui";

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });

/** Scores over time, oldest on the left. */
function Trend({ points }: { points: { score: number; at: string }[] }) {
  const w = 320;
  const h = 110;
  const pad = 6;
  const x = (i: number) => pad + (i / (points.length - 1)) * (w - pad * 2);
  const y = (score: number) => pad + (1 - score / 100) * (h - pad * 2);
  const first = points[0];
  const last = points[points.length - 1];
  return (
    <figure className="flex flex-col gap-1">
      <div className="flex gap-2">
        <div className="flex flex-col justify-between py-0.5 text-right text-xs text-ink/60" aria-hidden="true">
          <span>100</span>
          <span>50</span>
          <span>0</span>
        </div>
        <svg
          viewBox={`0 0 ${w} ${h}`}
          role="img"
          aria-label={`Scores for the last ${points.length} scored practices, from ${first.score} on ${date(first.at)} to ${last.score} on ${date(last.at)}`}
          className="w-full min-w-0 flex-1"
        >
          {[0, 50, 100].map((v) => (
            <line key={v} x1={0} x2={w} y1={y(v)} y2={y(v)} className="stroke-sand-light" strokeWidth={1} />
          ))}
          <polyline
            points={points.map((p, i) => `${x(i)},${y(p.score)}`).join(" ")}
            fill="none"
            className="stroke-teal"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {points.map((p, i) => (
            <circle key={i} cx={x(i)} cy={y(p.score)} r={i === points.length - 1 ? 4.5 : 2.5} className="fill-teal">
              <title>{`${p.score} · ${date(p.at)}`}</title>
            </circle>
          ))}
        </svg>
      </div>
      <figcaption className="flex justify-between pl-7 text-xs text-ink/60">
        <span>{date(first.at)}</span>
        <span>{date(last.at)}</span>
      </figcaption>
    </figure>
  );
}

function Areas({ title, areas }: { title: string; areas: Area[] }) {
  if (!areas.length) return null;
  return (
    <div className="flex flex-col gap-1">
      <h3 className="font-medium text-brand">{title}</h3>
      <ul className="flex flex-col gap-1">
        {areas.map((a) => (
          <li key={a.label} className="flex justify-between gap-3">
            <span>{a.label}</span>
            <span className="shrink-0 text-sm text-ink/70">{a.average} of 5</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Every Cue Coach practice someone has done: how their scores are moving, what's strong and what to work on,
 * then the whole list, 25 at a time. Students see their own; teachers see a student's (the database decides who).
 */
export async function CoachHistory({
  userId,
  kind,
  page,
  base,
  open,
  own,
}: {
  userId: string;
  kind: string | null;
  page: number;
  /** This page's address, for the filters and paging. */
  base: string;
  /** Where a practice opens: its id is added to the end. */
  open: string;
  own: boolean;
}) {
  const supabase = await createServerClient();
  const done = () => supabase.from("coach_sessions").select("mode").eq("user_id", userId).eq("status", "done");
  const list = supabase
    .from("coach_sessions")
    .select("id, mode, style, pose, score, created_at, teacher_note", { count: "exact" })
    .eq("user_id", userId)
    .eq("status", "done");
  const scored = supabase.from("coach_sessions").select("score, created_at, result").eq("user_id", userId).eq("status", "done").not("score", "is", null);
  const best = supabase.from("coach_sessions").select("score").eq("user_id", userId).eq("status", "done").not("score", "is", null);
  const from = (page - 1) * HISTORY_PAGE;
  const [{ data: modes }, { data: rows, count, error }, { data: recent }, { data: top }] = await Promise.all([
    done().order("created_at", { ascending: false }).limit(1000),
    (kind ? list.eq("mode", kind) : list).order("created_at", { ascending: false }).order("id").range(from, from + HISTORY_PAGE - 1),
    (kind ? scored.eq("mode", kind) : scored).order("created_at", { ascending: false }).limit(TREND_COUNT),
    (kind ? best.eq("mode", kind) : best).order("score", { ascending: false }).limit(1),
  ]);

  // Asking for a page past the end comes back as an error; anything else on page 1 is a real one.
  if (error && page === 1) {
    console.error("coach history failed", error.message);
    return <p className={card}>We couldn&rsquo;t load these practices. Please try again in a minute.</p>;
  }
  const kinds = [...new Set((modes ?? []).map((m) => m.mode))];
  if (!kinds.length) {
    return <p className={`${card} ${muted}`}>{own ? "Your scorecards will appear here after your first practice." : "No practices yet."}</p>;
  }
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / HISTORY_PAGE));
  const points = (recent ?? []).map((r) => ({ score: r.score as number, at: r.created_at })).reverse();
  const change = trendChange(points.map((p) => p.score));
  const { strong, work } = areasFrom((recent ?? []).slice(0, AREAS_FROM).map((r) => (r.result as { scores?: unknown } | null)?.scores));
  const bestScore = top?.[0]?.score;
  const pill = (href: string, label: string, on: boolean) => (
    <li key={label}>
      <Link
        href={href}
        aria-current={on ? "true" : undefined}
        className={`block min-h-10 rounded-full px-4 py-2 ${on ? "bg-white font-medium text-brand shadow-sm" : "text-ink/70 hover:text-brand"}`}
      >
        {label}
      </Link>
    </li>
  );

  return (
    <div className="flex flex-col gap-5">
      {kinds.length > 1 && (
        <nav aria-label="Kind of practice" className="-mx-1 overflow-x-auto px-1">
          <ul className="inline-flex gap-1 whitespace-nowrap rounded-full bg-sand-light p-1 text-sm">
            {pill(historyHref(base, null), "All", !kind)}
            {kinds.map((k) => pill(historyHref(base, k), modeLabel(k), kind === k))}
          </ul>
        </nav>
      )}

      {page === 1 && (
        <section className={`${card} flex flex-col gap-5`} aria-labelledby="progress-title">
          <h2 id="progress-title" className={sectionTitle}>
            {own ? "Your progress" : "Their progress"}
          </h2>
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-sm text-ink/60">{total === 1 ? "Practice" : "Practices"}</dt>
              <dd className="text-2xl font-medium text-brand">{total}</dd>
            </div>
            <div>
              <dt className="text-sm text-ink/60">Best score</dt>
              <dd className="text-2xl font-medium text-brand">{typeof bestScore === "number" ? bestScore : "None yet"}</dd>
            </div>
          </dl>
          {points.length > 1 && (
            <div className="flex flex-col gap-2">
              <h3 className="font-medium text-brand">Scores over time</h3>
              <Trend points={points} />
              {change !== null && (
                <p className={muted}>
                  {change > 0 ? `Up ${change} points` : change < 0 ? `Down ${-change} points` : "Holding steady"}: the latest three practices next to
                  the first three shown.
                </p>
              )}
            </div>
          )}
          <Areas title={own ? "Your strengths" : "Strengths"} areas={strong} />
          <Areas title="What to work on" areas={work} />
          {points.length > 0 && points.length < 3 && (
            <p className={muted}>Strengths and what to work on show after three scored practices.</p>
          )}
        </section>
      )}

      <section className="flex flex-col gap-3" aria-labelledby="all-title">
        <h2 id="all-title" className={sectionTitle}>
          {kind ? modeLabel(kind) : "Every practice"}
        </h2>
        {(rows ?? []).length === 0 ? (
          <p className={muted}>Nothing here.</p>
        ) : (
          <ul className={`${cardFlush} divide-y divide-sand-light`}>
            {(rows ?? []).map((s) => (
              <li key={s.id}>
                <Link href={`${open}/${s.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sand-light">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand-light font-semibold text-brand">
                    {typeof s.score === "number" ? s.score : "·"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{s.pose || modeLabel(s.mode)}</span>
                    <span className="block text-sm text-ink/60">
                      {modeLabel(s.mode)} · {s.style} · {date(s.created_at)}
                      {s.teacher_note ? " · teacher note" : ""}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-3">
            {page > 1 ? (
              <Link href={historyHref(base, kind, Math.min(page - 1, pages))} className={secondaryButton}>
                Newer
              </Link>
            ) : (
              <span />
            )}
            <span className={muted}>
              Page {Math.min(page, pages)} of {pages}
            </span>
            {page < pages ? (
              <Link href={historyHref(base, kind, page + 1)} className={secondaryButton}>
                Older
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
