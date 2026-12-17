"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { submitAssignment } from "@/app/app/training/actions";
import { field, mainButton } from "@/components/ui";
import { answersError, promptTarget, type Prompt } from "@/lib/guided";
import { countWords } from "@/lib/words";

/**
 * A guided reflection: an answer box for each prompt, each with its own word count. A revision starts from
 * what was sent before, with the teacher's note beside each answer they commented on.
 */
export function GuidedForm({
  assignmentId,
  prompts,
  revision,
  previous = {},
  notes = {},
}: {
  assignmentId: string;
  prompts: Prompt[];
  revision: boolean;
  /** The last answers, by prompt id, to revise from. */
  previous?: Record<string, string>;
  /** Teacher's notes on single answers, by prompt id. */
  notes?: Record<string, string>;
}) {
  const router = useRouter();
  const [requestId, setRequestId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>(previous);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setRequestId(crypto.randomUUID()), []);

  const anyTooLong = prompts.some((p) => countWords(answers[p.id] ?? "") > p.maxWords);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !requestId) return;
    const problem = answersError(prompts, answers);
    if (problem) {
      setError(problem.message);
      document.getElementById(`answer-${problem.promptId}`)?.focus();
      return;
    }
    setSending(true);
    setError(null);
    try {
      const result = await submitAssignment({ assignmentId, answers, requestId });
      if (result.ok) router.refresh();
      else setError(result.error);
    } catch {
      setError("We couldn't send that. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      <h2 className="text-lg font-semibold text-brand">{revision ? "Your revised reflection" : "Your reflection"}</h2>
      {prompts.map((p, i) => {
        const text = answers[p.id] ?? "";
        const words = countWords(text);
        const short = words < p.minWords;
        const long = words > p.maxWords;
        return (
          <div key={p.id} className="flex flex-col gap-2">
            <label htmlFor={`answer-${p.id}`} className="font-medium text-brand">
              {prompts.length > 1 && <span className="text-ink/70">{i + 1}. </span>}
              <span className="whitespace-pre-wrap">{p.text}</span>
            </label>
            {notes[p.id] && (
              <p className="rounded-xl border-l-4 border-accent bg-sand-light p-3 text-sm">
                <span className="font-medium">Teacher&rsquo;s note: </span>
                {notes[p.id]}
              </p>
            )}
            <textarea
              id={`answer-${p.id}`}
              rows={7}
              value={text}
              onChange={(e) => setAnswers((a) => ({ ...a, [p.id]: e.target.value }))}
              aria-describedby={`count-${p.id}`}
              className={`${field} py-3`}
            />
            <p
              id={`count-${p.id}`}
              aria-live="polite"
              className={`text-sm ${long ? "font-medium text-red-800" : short ? "text-ink/70" : "text-teal"}`}
            >
              {words} {words === 1 ? "word" : "words"} · {promptTarget(p)}
              {long ? ` · please trim ${(words - p.maxWords).toLocaleString("en-US")} to send` : ""}
            </p>
          </div>
        );
      })}
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button type="submit" disabled={sending || !requestId || anyTooLong} className={`${mainButton} self-start`}>
        {sending ? "Sending…" : "Send to my teacher"}
      </button>
    </form>
  );
}
