"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { answerCard } from "./actions";
import { CATEGORIES, type Category, type SanskritCard } from "@/lib/sanskrit";
import { card, mainButton, secondaryButton } from "@/components/ui";

const SESSION = 20;

/** Flip a card, then say whether you knew it. Progress saves as you go. */
export function Flashcards({ cards }: { cards: SanskritCard[] }) {
  const router = useRouter();
  const [category, setCategory] = useState<Category | "All">("All");
  const [direction, setDirection] = useState<"sanskrit" | "english">("sanskrit");
  const [answered, setAnswered] = useState<Set<string>>(new Set());
  const [flipped, setFlipped] = useState(false);
  const [counts, setCounts] = useState({ got: 0, learning: 0 });
  const [error, setError] = useState<string | null>(null);

  // Fresh cards from the server (after "Keep going") start a new set.
  useEffect(() => {
    setAnswered(new Set());
    setCounts({ got: 0, learning: 0 });
  }, [cards]);

  const queue = useMemo(
    () => cards.filter((c) => (category === "All" || c.category === category) && !answered.has(c.term)).slice(0, SESSION - answered.size),
    [cards, category, answered],
  );
  const current = queue[0];

  function answer(gotIt: boolean) {
    if (!current) return;
    setAnswered((a) => new Set(a).add(current.term));
    setCounts((c) => (gotIt ? { ...c, got: c.got + 1 } : { ...c, learning: c.learning + 1 }));
    setFlipped(false);
    answerCard(current.term, gotIt).then((r) => setError(r.ok ? null : r.error));
  }

  const front = current ? (direction === "sanskrit" ? current.term : current.meaning) : "";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <select value={category} onChange={(e) => setCategory(e.target.value as Category | "All")} aria-label="Category" className="min-h-11 rounded-xl border border-sand bg-white px-3">
          <option value="All">All cards</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setDirection((d) => (d === "sanskrit" ? "english" : "sanskrit"));
            setFlipped(false);
          }}
          className={secondaryButton}
        >
          {direction === "sanskrit" ? "Show English first" : "Show Sanskrit first"}
        </button>
      </div>

      {current ? (
        <>
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? "Show the front of the card" : "Flip the card"}
            className={`${card} flex min-h-56 flex-col items-center justify-center gap-3 text-center transition`}
          >
            <span className="text-xs font-medium uppercase tracking-wider text-accent">{current.category}</span>
            <span className="text-2xl font-medium text-brand">{front}</span>
            {flipped ? (
              <span className="flex flex-col gap-1">
                {direction === "sanskrit" ? (
                  <span className="text-lg">{current.meaning}</span>
                ) : (
                  <span className="text-lg font-medium">{current.term}</span>
                )}
                <span className="text-ink/70">Say: {current.say}</span>
              </span>
            ) : (
              <span className="text-sm text-ink/60">Tap to flip</span>
            )}
          </button>
          {flipped && (
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => answer(false)} className={secondaryButton}>
                Still learning
              </button>
              <button type="button" onClick={() => answer(true)} className={mainButton}>
                Got it
              </button>
            </div>
          )}
          <p className="text-center text-sm text-ink/60">
            {answered.size + 1} of {Math.min(SESSION, answered.size + queue.length)}
          </p>
        </>
      ) : (
        <div className={`${card} text-center`}>
          <p className="text-lg font-medium text-brand">{answered.size ? "Nice work. That's today's set." : "Nothing due in this set right now."}</p>
          {answered.size > 0 && (
            <p className="mt-1 text-ink/70">
              {counts.got} got it · {counts.learning} still learning
            </p>
          )}
          <button
            type="button"
            onClick={() => router.refresh()}
            className={`${secondaryButton} mt-4`}
          >
            Keep going
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
