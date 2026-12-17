"use client";

import { useCallback, useRef, useState } from "react";
import { newId, PromptsEditor } from "@/app/teach/content/PromptsEditor";
import { field } from "@/components/ui";
import { essayFromPrompts, promptsFromEssay, type AssignmentKind, type Prompt } from "@/lib/guided";

const KINDS: [AssignmentKind, string][] = [
  ["essay", "Reflective essay"],
  ["guided", "Guided reflection"],
  ["reading", "Reading"],
];

/**
 * An assignment's type, what students read, and its limits. Switching an essay to a guided reflection makes its
 * prompt Prompt 1; switching back combines the prompts, numbered, into one essay prompt.
 */
export function AssignmentKindFields({
  kind: initialKind,
  instructions: initialInstructions,
  prompts: initialPrompts,
  minWords,
  maxWords,
  labelClass = "font-medium text-brand",
}: {
  kind: string;
  instructions: string;
  prompts: Prompt[];
  minWords: number | null;
  maxWords: number | null;
  labelClass?: string;
}) {
  const [kind, setKind] = useState<AssignmentKind>(initialKind === "guided" || initialKind === "reading" ? initialKind : "essay");
  const [instructions, setInstructions] = useState(initialInstructions);
  const [startPrompts, setStartPrompts] = useState<Prompt[]>(initialPrompts);
  const [round, setRound] = useState(0);
  const latest = useRef<Prompt[]>(initialPrompts);
  const remember = useCallback((p: Prompt[]) => {
    latest.current = p;
  }, []);
  const [limits, setLimits] = useState({ min: minWords ?? "", max: maxWords ?? "" } as { min: number | string; max: number | string });

  function switchTo(next: AssignmentKind) {
    if (next === kind) return;
    if (next === "guided") {
      setStartPrompts(latest.current.some((p) => p.text.trim()) ? latest.current : promptsFromEssay(instructions, newId));
      setInstructions(latest.current.some((p) => p.text.trim()) ? instructions : "");
      setRound((r) => r + 1);
    } else if (kind === "guided") {
      setInstructions(essayFromPrompts(instructions, latest.current));
      latest.current = [];
      if (next === "essay") setLimits({ min: 300, max: 3000 });
    }
    setKind(next);
  }

  return (
    <>
      <input type="hidden" name="assignmentKind" value={kind} />
      <label className="flex flex-col gap-1">
        <span className={labelClass}>Type</span>
        <select value={kind} onChange={(e) => switchTo(e.target.value as AssignmentKind)} className={field}>
          {KINDS.map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        {kind === "guided" && initialKind !== "guided" && (
          <span className="text-sm text-ink/70">The prompt is now Prompt 1. Split it into more prompts if you like, then save.</span>
        )}
        {kind !== "guided" && initialKind === "guided" && (
          <span className="text-sm text-ink/70">The prompts are combined, numbered, into one essay prompt below. Check it, then save.</span>
        )}
      </label>
      <label className="flex flex-col gap-1">
        <span className={labelClass}>{kind === "guided" ? "Introduction (optional)" : kind === "essay" ? "Essay prompt" : "What to read, and what to send back"}</span>
        <textarea
          name="instructions"
          rows={kind === "guided" ? 4 : 8}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          className={`${field} py-3`}
        />
      </label>
      {kind === "guided" ? (
        <PromptsEditor key={round} initial={startPrompts} onChange={remember} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Min words</span>
            <input
              name="minWords"
              type="number"
              min={1}
              max={5000}
              value={limits.min}
              onChange={(e) => setLimits((l) => ({ ...l, min: e.target.value }))}
              className={field}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Max words</span>
            <input
              name="maxWords"
              type="number"
              min={1}
              max={20000}
              value={limits.max}
              onChange={(e) => setLimits((l) => ({ ...l, max: e.target.value }))}
              placeholder="3000"
              className={field}
            />
          </label>
        </div>
      )}
    </>
  );
}
