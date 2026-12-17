"use client";

import { useEffect, useState } from "react";
import { field, secondaryButton } from "@/components/ui";
import { MAX_PROMPTS, PROMPT_MAX_WORDS, PROMPT_MIN_WORDS, type Prompt } from "@/lib/guided";

export const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10));
const blank = (): Prompt => ({ id: newId(), text: "", minWords: PROMPT_MIN_WORDS, maxWords: PROMPT_MAX_WORDS });

/**
 * A guided reflection's prompts: each its own question with its own word limits. Sent with the form as JSON
 * in a hidden "prompts" field.
 */
export function PromptsEditor({ initial = [], onChange }: { initial?: Prompt[]; onChange?: (prompts: Prompt[]) => void }) {
  const [prompts, setPrompts] = useState<Prompt[]>(initial.length ? initial : [blank()]);
  useEffect(() => onChange?.(prompts), [prompts, onChange]);
  const change = (i: number, patch: Partial<Prompt>) => setPrompts((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const move = (i: number, by: -1 | 1) =>
    setPrompts((ps) => {
      const next = [...ps];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 font-medium text-brand">Prompts</legend>
      <p className="-mt-1 text-sm text-ink/70">
        Students get an answer box for each prompt. Each one asks for {PROMPT_MIN_WORDS}–{PROMPT_MAX_WORDS.toLocaleString("en-US")} words unless you
        change it; {PROMPT_MAX_WORDS.toLocaleString("en-US")} is the most.
      </p>
      <input type="hidden" name="prompts" value={JSON.stringify(prompts)} />
      <ol className="flex flex-col gap-3">
        {prompts.map((p, i) => (
          <li key={p.id} className="flex flex-col gap-2 rounded-xl border border-sand p-3">
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-brand">Prompt {i + 1}</span>
              <textarea value={p.text} onChange={(e) => change(i, { text: e.target.value })} rows={2} required className={`${field} py-3`} />
            </label>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium text-brand">Min words</span>
                <input
                  type="number"
                  min={1}
                  max={PROMPT_MAX_WORDS}
                  value={p.minWords}
                  onChange={(e) => change(i, { minWords: Number(e.target.value) })}
                  className={`${field} w-28`}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium text-brand">Max words</span>
                <input
                  type="number"
                  min={1}
                  max={PROMPT_MAX_WORDS}
                  value={p.maxWords}
                  onChange={(e) => change(i, { maxWords: Number(e.target.value) })}
                  className={`${field} w-28`}
                />
              </label>
              <div className="ml-auto flex gap-2">
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move prompt ${i + 1} up`} className={secondaryButton}>
                  ↑
                </button>
                <button
                  type="button"
                  disabled={i === prompts.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label={`Move prompt ${i + 1} down`}
                  className={secondaryButton}
                >
                  ↓
                </button>
                <button
                  type="button"
                  disabled={prompts.length === 1}
                  onClick={() => setPrompts((ps) => ps.filter((_, j) => j !== i))}
                  aria-label={`Remove prompt ${i + 1}`}
                  className={secondaryButton}
                >
                  Remove
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      {prompts.length < MAX_PROMPTS && (
        <button type="button" onClick={() => setPrompts((ps) => [...ps, blank()])} className={`${secondaryButton} self-start`}>
          Add a prompt
        </button>
      )}
    </fieldset>
  );
}
