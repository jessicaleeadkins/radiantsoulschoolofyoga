import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { isHistoryKind, pageNumber } from "@/lib/coach-history";
import { CoachHistory } from "@/components/CoachHistory";
import { muted, pageTitle } from "@/components/ui";

export const metadata = { title: "Your Cue Coach history" };

/** Every practice and scorecard of their own, from the very first. */
export default async function CoachHistoryPage({ searchParams }: { searchParams: Promise<{ kind?: string; page?: string }> }) {
  const me = await requireProfile();
  const { kind, page } = await searchParams;
  return (
    <div className="flex flex-col gap-5">
      <Link href="/app/coach" className="self-start text-sm text-brand underline underline-offset-4">
        ← Cue Coach
      </Link>
      <div>
        <h1 className={pageTitle}>Your history</h1>
        <p className={muted}>Every practice you&rsquo;ve done. Open one to see your words and the full scorecard.</p>
      </div>
      <CoachHistory userId={me.id} kind={isHistoryKind(kind) ? kind : null} page={pageNumber(page)} base="/app/coach/history" open="/app/coach" own />
    </div>
  );
}
