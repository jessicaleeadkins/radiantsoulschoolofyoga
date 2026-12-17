"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { runAssist } from "@/app/app/coach/assists/actions";
import { DIRECTIONS, REGIONS, type Direction, type Region } from "@/lib/assists";
import type { CoachResult } from "@/lib/coach";
import { BodyMap } from "@/components/BodyMap";
import { PoseFigure } from "@/components/PoseFigure";
import { Scorecard } from "@/app/app/coach/Scorecard";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

type Scenario = { id: string; pose: string; title: string; situation: string };

export function AssistPractice({ scenario, poseKey }: { scenario: Scenario; poseKey: string | null }) {
  const startedAt = useRef(Date.now());
  const [touch, setTouch] = useState<boolean | null>(null);
  const [hands, setHands] = useState<Partial<Record<Region, Direction>>>({});
  const [consent, setConsent] = useState("");
  const [cue, setCue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; result: CoachResult; loggedMinutes: number | null } | null>(null);
  const [pending, startTransition] = useTransition();

  const toggle = (r: string) =>
    setHands((h) => {
      const next = { ...h };
      if (next[r as Region]) delete next[r as Region];
      else next[r as Region] = "steady";
      return next;
    });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const r = await runAssist(scenario.id, { touch, hands, consent, cue }, startedAt.current);
      if (r.ok) setDone(r);
      else setError(r.error);
    });
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        {done.loggedMinutes !== null && (
          <p role="status" className="rounded-xl bg-teal/10 p-3 text-sm">
            {done.loggedMinutes} {done.loggedMinutes === 1 ? "minute" : "minutes"} added to your hours, waiting for your teacher&rsquo;s approval.
          </p>
        )}
        <Scorecard result={done.result} />
        <div className="flex flex-wrap gap-3">
          <Link href="/app/coach/assists" className={mainButton}>
            Another scenario
          </Link>
          <button
            type="button"
            className={secondaryButton}
            onClick={() => {
              setDone(null);
              setTouch(null);
              setHands({});
              setConsent("");
              setCue("");
              startedAt.current = Date.now();
            }}
          >
            Try this one again
          </button>
        </div>
      </div>
    );
  }

  const chosen = Object.keys(hands);
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <section className={`${card} flex flex-col items-center gap-3 sm:flex-row sm:items-start`} aria-label="The student">
        <PoseFigure name={scenario.pose} size={120} label={scenario.pose} />
        <p className="text-lg">{scenario.situation}</p>
      </section>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium text-brand">Would you offer a hands-on assist?</legend>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="radio" name="touch" checked={touch === true} onChange={() => setTouch(true)} className="h-5 w-5 accent-brand" />
          Yes, with their consent
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="radio" name="touch" checked={touch === false} onChange={() => setTouch(false)} className="h-5 w-5 accent-brand" />
          No, I&rsquo;d offer a verbal cue or a prop instead
        </label>
      </fieldset>

      {touch === true && (
        <>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-brand">How would you ask for consent?</span>
            <textarea
              value={consent}
              onChange={(e) => setConsent(e.target.value)}
              rows={3}
              maxLength={1500}
              placeholder="Write it as you'd say it to the student."
              className={`${field} py-3`}
            />
          </label>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 font-medium text-brand">Where do your hands go, and which way do they guide?</legend>
            <p className="-mt-2 text-sm text-ink/70">Tap the figure near a part of the body, or tick it in the list.</p>
            <div className="flex flex-col gap-4 md:flex-row md:items-start">
              {poseKey && (
                <div className="rounded-2xl bg-white p-2 ring-1 ring-sand-light">
                  <BodyMap poseKey={poseKey} chosen={chosen} onToggle={toggle} width={320} />
                </div>
              )}
              <ul className="flex flex-1 flex-col gap-1">
                {REGIONS.map((r) => {
                  const on = Boolean(hands[r.key]);
                  return (
                    <li key={r.key} className={`flex flex-wrap items-center gap-2 rounded-xl px-2 py-1 ${on ? "bg-accent/10" : ""}`}>
                      <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3">
                        <input type="checkbox" checked={on} onChange={() => toggle(r.key)} className="h-5 w-5 accent-brand" />
                        {r.label}
                      </label>
                      {on && (
                        <select
                          value={hands[r.key]}
                          onChange={(e) => setHands((h) => ({ ...h, [r.key]: e.target.value as Direction }))}
                          aria-label={`Which way at the ${r.label.toLowerCase()}`}
                          className={`${field} min-h-11 w-auto py-1`}
                        >
                          {DIRECTIONS.map((d) => (
                            <option key={d.key} value={d.key}>
                              {d.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </fieldset>
        </>
      )}

      {touch !== null && (
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">{touch ? "What would you say as you assist?" : "What would you offer instead?"}</span>
          <textarea
            value={cue}
            onChange={(e) => setCue(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder={touch ? "The cue that goes with your hands." : "A verbal cue, a prop, or both."}
            className={`${field} py-3`}
          />
        </label>
      )}

      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending || touch === null} className={`${mainButton} self-start`}>
        {pending ? "Checking…" : "Check my assist"}
      </button>
    </form>
  );
}
