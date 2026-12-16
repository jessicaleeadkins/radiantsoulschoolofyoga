import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { DECK, deckStats, dueCards } from "@/lib/sanskrit";
import { easternToday } from "@/lib/pricing";
import { Flashcards } from "./Flashcards";
import { muted, pageTitle } from "@/components/ui";

export const metadata = { title: "Sanskrit · Cue Coach" };

/** Sanskrit flashcards: today's due cards first, then new ones. */
export default async function SanskritPage() {
  const me = await requireProfile();
  const supabase = await createServerClient();
  const { data: progress } = await supabase.from("sanskrit_progress").select("term, box, due_on, reviews").eq("user_id", me.id);
  const today = easternToday();
  const stats = deckStats(DECK, progress ?? []);
  const cards = dueCards(DECK, progress ?? [], today, DECK.length);
  return (
    <div className="flex flex-col gap-6">
      <Link href="/app/coach" className="self-start text-sm text-brand underline underline-offset-4">
        ← Coach
      </Link>
      <div>
        <h1 className={pageTitle}>Sanskrit flashcards</h1>
        <p className={muted}>
          {stats.learned} learned · {stats.learning} learning · {stats.fresh} new. Cards you know come back less often; ones you&rsquo;re still learning
          come back sooner.
        </p>
      </div>
      <Flashcards cards={cards} />
    </div>
  );
}
