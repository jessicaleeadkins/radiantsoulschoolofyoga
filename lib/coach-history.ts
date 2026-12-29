// Reading a run of Cue Coach scorecards: the trend, what's strong and what to work on.
import { MODES } from "@/lib/coach";

export const HISTORY_PAGE = 25;
/** Scored practices the trend shows, and the ones strengths are drawn from. */
export const TREND_COUNT = 30;
export const AREAS_FROM = 20;

/** The kinds a history can be narrowed to. */
export const HISTORY_KINDS: string[] = [...MODES.map((m) => m.value), "assist"];
export const isHistoryKind = (v: unknown): v is string => typeof v === "string" && HISTORY_KINDS.includes(v);

/** A page number from the address bar: 1 or more. */
export function pageNumber(v: unknown): number {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
}

export type Area = { label: string; average: number; count: number };
type Score = { key?: string; label?: string; score?: number | null };

/**
 * Average out of 5 for each thing the scorecards judge. Needs three scored practices, and an area judged at
 * least twice, so one off day doesn't label anyone. Challenges are left out: each one asks for something else.
 */
export function areasFrom(scorecards: unknown[]): { strong: Area[]; work: Area[] } {
  const cards = scorecards.filter((c): c is Score[] => Array.isArray(c));
  if (cards.length < 3) return { strong: [], work: [] };
  const sums = new Map<string, { total: number; count: number }>();
  for (const s of cards.flat()) {
    if (!s || typeof s.score !== "number" || !s.label || s.key === "challenge") continue;
    const got = sums.get(s.label) ?? { total: 0, count: 0 };
    sums.set(s.label, { total: got.total + s.score, count: got.count + 1 });
  }
  const areas = [...sums]
    .filter(([, v]) => v.count >= 2)
    .map(([label, v]) => ({ label, average: Math.round((v.total / v.count) * 10) / 10, count: v.count }))
    .sort((a, b) => b.average - a.average);
  const strong = areas.filter((a) => a.average >= 3.5).slice(0, 2);
  const work = areas
    .filter((a) => !strong.includes(a) && a.average < 4.5)
    .slice(-2)
    .reverse();
  return { strong, work };
}

/** How the latest three scores compare with the first three shown, oldest first; null with fewer than six. */
export function trendChange(scores: number[]): number | null {
  if (scores.length < 6) return null;
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.round(mean(scores.slice(-3)) - mean(scores.slice(0, 3)));
}

/** An address with this kind and page, leaving out the usual ones. */
export function historyHref(base: string, kind: string | null, page = 1): string {
  const [path, query] = base.split("?");
  const q = new URLSearchParams(query);
  if (kind) q.set("kind", kind);
  if (page > 1) q.set("page", String(page));
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}
