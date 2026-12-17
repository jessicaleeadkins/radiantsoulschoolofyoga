"use client";

import { useState } from "react";
import { POSES, type CoachResult, type LanguageCheck } from "@/lib/coach";
import { PoseFigure } from "@/components/PoseFigure";
import { PoseStrip } from "@/components/PoseStrip";
import { BodyMap } from "@/components/BodyMap";
import { directionLabel, regionLabel } from "@/lib/assists";
import { matchPose } from "@/lib/poses";

/** A hands-on assist: their hands against the approved ones, then the model cue and the reasoning. */
function AssistAnswer({ assist }: { assist: NonNullable<CoachResult["assist"]> }) {
  const k = assist.key;
  const poseKey = matchPose(assist.pose, POSES);
  const theirs = Object.keys(assist.hands);
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-sand-light p-4">
      <h3 className="font-medium text-brand">The approved assist</h3>
      {k.should_touch ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          {poseKey && (
            <div className="rounded-xl bg-white p-2">
              <BodyMap poseKey={poseKey} chosen={assist.touched ? theirs : []} answer={k.regions} width={240} />
            </div>
          )}
          <div className="flex flex-col gap-1 text-sm">
            <p>
              <span className="mr-1 inline-block h-3 w-3 rounded-full border-2 border-teal bg-teal/20 align-middle" aria-hidden="true" />
              Hands on: {k.regions.map((r) => `${regionLabel(r)}${k.directions[r] ? ` (${directionLabel(k.directions[r])})` : ""}`).join(", ")}
            </p>
            {assist.touched && theirs.length > 0 && (
              <p>
                <span className="mr-1 inline-block h-3 w-3 rounded-full bg-accent align-middle" aria-hidden="true" />
                Yours: {theirs.map((r) => `${regionLabel(r)} (${directionLabel(assist.hands[r])})`).join(", ")}
              </p>
            )}
            {k.key_cue && <p className="mt-1 italic">&ldquo;{k.key_cue}&rdquo;</p>}
          </div>
        </div>
      ) : (
        <p>No touch for this student. {k.alternative}</p>
      )}
      {k.should_touch && k.alternative && <p className="text-sm">No-touch option: {k.alternative}</p>}
      {k.why && <p className="text-sm">{k.why}</p>}
      {k.contraindications && <p className="text-sm text-ink/70">Not for: {k.contraindications}</p>}
    </div>
  );
}

function band(score: number) {
  if (score >= 85) return { label: "Beautiful", tone: "text-teal" };
  if (score >= 70) return { label: "Strong", tone: "text-teal" };
  if (score >= 50) return { label: "Growing", tone: "text-accent" };
  return { label: "Keep practicing", tone: "text-accent" };
}

/**
 * The coach's feedback. Brief: the score, one thing that worked and one to try, with the full breakdown a tap away.
 * Otherwise every criterion, what worked, what to try, and the extras for each mode.
 */
export function Scorecard({ result, language, brief = false }: { result: CoachResult; language?: LanguageCheck | null; brief?: boolean }) {
  const [open, setOpen] = useState(!brief);
  const overall = result.overall;
  if (!open && typeof overall === "number") {
    const worked = result.strengths?.[0];
    const next = result.improvements?.[0];
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full bg-brand text-white">
            <span className="text-2xl font-semibold leading-none">{overall}</span>
            <span className="text-[0.65rem] uppercase tracking-wider">of 100</span>
          </div>
          <p className={`text-lg font-medium ${band(overall).tone}`}>{band(overall).label}</p>
        </div>
        {worked && (
          <p>
            <span className="font-medium text-teal">What worked: </span>
            {worked}
          </p>
        )}
        {next && (
          <p>
            <span className="font-medium text-accent">Try next: </span>
            {next}
          </p>
        )}
        {result.example_cue && (
          <p className="rounded-xl bg-sand-light p-3 italic">&ldquo;{result.example_cue}&rdquo;</p>
        )}
        <button type="button" onClick={() => setOpen(true)} className="self-start font-medium text-brand underline underline-offset-4">
          See full breakdown
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      {typeof overall === "number" && (
        <div className="flex items-center gap-4">
          <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full bg-brand text-white">
            <span className="text-2xl font-semibold leading-none">{overall}</span>
            <span className="text-[0.65rem] uppercase tracking-wider">of 100</span>
          </div>
          <p className={`text-lg font-medium ${band(overall).tone}`}>{band(overall).label}</p>
        </div>
      )}

      {result.scores && (
        <ul className="flex flex-col gap-3">
          {result.scores.map((s) => (
            <li key={s.key}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium">{s.label}</span>
                <span className="text-sm text-ink/70">{s.score === null ? "Not judged" : `${s.score}/5`}</span>
              </div>
              {s.score !== null && (
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-sand-light" aria-hidden="true">
                  <div className="h-full rounded-full bg-teal" style={{ width: `${(s.score / 5) * 100}%` }} />
                </div>
              )}
              {s.note && <p className="mt-1 text-sm text-ink/70">{s.note}</p>}
            </li>
          ))}
        </ul>
      )}

      {language && (language.directive.length > 0 || language.invitational.length > 0) && (
        <div className="flex flex-col gap-2">
          <h3 className="font-medium text-brand">Language check</h3>
          {language.invitational.length > 0 && (
            <p className="text-sm">
              <span className="text-teal">Invitational words you used:</span> {language.invitational.join(", ")}
            </p>
          )}
          {language.directive.map((d) => (
            <p key={d.phrase} className="text-sm">
              <span className="rounded bg-sand-light px-1.5 py-0.5 font-medium">&ldquo;{d.phrase}&rdquo;</span> → try {d.suggestion}
            </p>
          ))}
        </div>
      )}

      {result.pacing && (
        <div className="rounded-xl bg-sand-light p-4">
          <h3 className="font-medium text-brand">Pacing</h3>
          <p className="mt-1">
            {result.pacing.verdict === "rushed" ? "A little rushed" : result.pacing.verdict === "slow" ? "On the slow side" : "Steady"}
            {result.pacing.wpm ? ` · about ${result.pacing.wpm} words a minute` : ""}
            {result.pacing.seconds ? ` · ${Math.floor(result.pacing.seconds / 60)}m ${result.pacing.seconds % 60}s spoken` : ""}
          </p>
          {result.pacing.notes.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-sm">
              {result.pacing.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {result.sanskrit_used && result.sanskrit_used.length > 0 && (
        <div>
          <h3 className="font-medium text-brand">Sanskrit you used</h3>
          <ul className="mt-1 flex flex-col gap-1 text-sm">
            {result.sanskrit_used.map((t) => (
              <li key={t.term}>
                <span className={`font-medium ${t.ok ? "text-teal" : "text-accent"}`}>{t.term}</span>
                {t.note ? ` · ${t.note}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.answer && <p className="whitespace-pre-line">{result.answer}</p>}

      {result.strengths && result.strengths.length > 0 && (
        <div>
          <h3 className="font-medium text-brand">What worked</h3>
          <ul className="mt-1 list-disc pl-5">
            {result.strengths.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {result.improvements && result.improvements.length > 0 && (
        <div>
          <h3 className="font-medium text-brand">Try next time</h3>
          <ul className="mt-1 list-disc pl-5">
            {result.improvements.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {result.rewrites && result.rewrites.length > 0 && (
        <div>
          <h3 className="font-medium text-brand">Rewrites</h3>
          <ul className="mt-1 flex flex-col gap-2">
            {result.rewrites.map((r) => (
              <li key={r.original} className="text-sm">
                <s className="text-ink/60">{r.original}</s> → <span className="text-teal">{r.better}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.assist && <AssistAnswer assist={result.assist} />}

      {result.transitions && result.transitions.length > 0 && (
        <div>
          <h3 className="font-medium text-brand">Your sequence</h3>
          <div className="mt-2">
            <PoseStrip poses={[result.transitions[0].from, ...result.transitions.map((t) => t.to)]} label="Your sequence, pose by pose" />
          </div>
        </div>
      )}
      {result.transitions && result.transitions.length > 0 && (
        <div>
          <h3 className="font-medium text-brand">Transitions</h3>
          <ol className="mt-2 flex flex-col gap-2">
            {result.transitions.map((t, i) => (
              <li key={i} className={`rounded-xl p-3 text-sm ${t.verdict === "rough" ? "bg-sand-light" : ""}`}>
                <span className="mb-1 flex items-end gap-1" aria-hidden="true">
                  <PoseFigure name={t.from} size={44} />
                  {(t.from || t.to) && <span className="pb-2 text-ink/40">→</span>}
                  <PoseFigure name={t.to} size={44} />
                </span>
                <span className="font-medium">
                  {t.from} → {t.to}
                </span>{" "}
                <span className={t.verdict === "rough" ? "text-accent" : "text-teal"}>{t.verdict === "rough" ? "rough" : "smooth"}</span>
                {t.why && <span className="block text-ink/70">{t.why}</span>}
                {t.try && <span className="block">Try: {t.try}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}
      {result.suggested_sequence && result.suggested_sequence.length > 0 && (
        <div>
          <h3 className="font-medium text-brand">Suggested order</h3>
          <div className="mt-2">
            <PoseStrip poses={result.suggested_sequence} label="Suggested order, pose by pose" />
          </div>
        </div>
      )}

      {result.ideas && result.ideas.length > 0 && (
        <ul className="flex flex-col gap-3">
          {result.ideas.map((idea) => (
            <li key={idea.name} className="rounded-xl bg-sand-light p-4">
              <p className="font-medium text-brand">{idea.name}</p>
              <div className="mt-2 flex items-end gap-3">
                <span className="flex flex-col items-center gap-1 text-center text-xs text-ink/70">
                  <PoseFigure name={idea.from} size={72} />
                  {idea.from}
                </span>
                <span className="pb-6 text-xl text-ink/40" aria-hidden="true">
                  →
                </span>
                <span className="flex flex-col items-center gap-1 text-center text-xs text-ink/70">
                  <PoseFigure name={idea.to} size={72} />
                  {idea.to}
                </span>
              </div>
              <p className="mt-2">{idea.how}</p>
              {idea.cue && <p className="mt-2 italic">&ldquo;{idea.cue}&rdquo;</p>}
              {idea.breath && <p className="mt-1 text-sm">Breath: {idea.breath}</p>}
              {idea.watch_for && <p className="mt-1 text-sm text-ink/70">Watch for: {idea.watch_for}</p>}
            </li>
          ))}
        </ul>
      )}

      {result.threads && result.threads.length > 0 && (
        <div>
          <h3 className="font-medium text-brand">Weave it through your class</h3>
          <ul className="mt-1 list-disc pl-5">
            {result.threads.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}
      {result.tightened && (
        <div className="rounded-xl bg-sand-light p-4">
          <h3 className="font-medium text-brand">Your talk, tightened</h3>
          <p className="mt-1 whitespace-pre-line italic">{result.tightened}</p>
        </div>
      )}

      {result.example_cue && (
        <div className="rounded-xl bg-sand-light p-4">
          <h3 className="font-medium text-brand">A model cue</h3>
          <p className="mt-1 italic">&ldquo;{result.example_cue}&rdquo;</p>
        </div>
      )}
      {result.subtle_anatomy && (
        <div>
          <h3 className="font-medium text-brand">Subtle anatomy</h3>
          <p className="mt-1">{result.subtle_anatomy}</p>
        </div>
      )}
      {result.adjustment && (
        <div>
          <h3 className="font-medium text-brand">Hands-on adjustment</h3>
          <p className="mt-1">{result.adjustment}</p>
        </div>
      )}
    </div>
  );
}
