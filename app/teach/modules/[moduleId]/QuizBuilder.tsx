"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { saveQuiz } from "@/app/teach/content/actions";
import { field, secondaryButton } from "@/components/ui";

export type QuizDraft = { prompt: string; options: string[]; correctIndex: number; explanation: string };

const blank = (): QuizDraft => ({ prompt: "", options: ["", ""], correctIndex: -1, explanation: "" });

/** Write a lecture's quiz: questions, 2–6 answers each, the right one, and why. Saving an empty list removes the quiz. */
export function QuizBuilder({ lessonId, initial }: { lessonId: string; initial: QuizDraft[] }) {
  const router = useRouter();
  const uid = useId();
  const [questions, setQuestions] = useState<QuizDraft[]>(initial);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const change = (i: number, patch: Partial<QuizDraft>) => setQuestions((qs) => qs.map((q, n) => (n === i ? { ...q, ...patch } : q)));

  function save() {
    setMessage(null);
    const payload = questions.map((q) => ({ prompt: q.prompt, options: q.options, correctIndex: q.correctIndex, explanation: q.explanation }));
    startTransition(async () => {
      const r = await saveQuiz(lessonId, payload);
      if (!r.ok) return setMessage({ ok: false, text: r.error });
      setMessage({ ok: true, text: payload.length === 0 ? "Quiz removed. Students mark this lecture done themselves." : "Quiz saved." });
      router.refresh();
    });
  }

  return (
    <div className="mt-5 flex flex-col gap-4 border-t border-sand-light pt-4">
      <div>
        <h3 className="font-medium text-brand">Quiz</h3>
        <p className="text-sm text-ink/70">
          Students need 80% to pass, can retake it as often as they like, and the next step opens once they pass.
          {questions.length === 0 && " No quiz yet: students mark this lecture done themselves."}
        </p>
      </div>

      {questions.map((q, i) => {
        const n = i + 1;
        return (
          <fieldset key={i} aria-label={`Question ${n}`} className="flex flex-col gap-3 rounded-xl border border-sand p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium uppercase tracking-wide text-accent">Question {n}</span>
              <button
                type="button"
                onClick={() => setQuestions((qs) => qs.filter((_, k) => k !== i))}
                className="text-sm text-brand underline underline-offset-4"
                aria-label={`Remove question ${n}`}
              >
                Remove
              </button>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-brand">Question</span>
              <input value={q.prompt} onChange={(e) => change(i, { prompt: e.target.value })} className={field} />
            </label>
            <div className="flex flex-col gap-2">
              <span className="text-sm text-ink/70">Answers: tick the right one.</span>
              {q.options.map((opt, k) => (
                <div key={k} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`${uid}-q${i}`}
                    checked={q.correctIndex === k}
                    onChange={() => change(i, { correctIndex: k })}
                    aria-label={`Answer ${k + 1} is right`}
                    className="h-5 w-5 shrink-0 accent-brand"
                  />
                  <label className="flex-1">
                    <span className="sr-only">Answer {k + 1}</span>
                    <input
                      value={opt}
                      onChange={(e) => change(i, { options: q.options.map((o, m) => (m === k ? e.target.value : o)) })}
                      placeholder={`Answer ${k + 1}`}
                      className={`${field} w-full`}
                    />
                  </label>
                  {q.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        change(i, {
                          options: q.options.filter((_, m) => m !== k),
                          correctIndex: q.correctIndex === k ? -1 : q.correctIndex > k ? q.correctIndex - 1 : q.correctIndex,
                        })
                      }
                      aria-label={`Remove answer ${k + 1}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink/60 hover:bg-sand-light"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
              {q.options.length < 6 && (
                <button type="button" onClick={() => change(i, { options: [...q.options, ""] })} className="self-start text-sm text-brand underline underline-offset-4">
                  Add an answer
                </button>
              )}
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-brand">Why (shown after they answer)</span>
              <input value={q.explanation} onChange={(e) => change(i, { explanation: e.target.value })} className={field} />
            </label>
          </fieldset>
        );
      })}

      <div className="flex flex-wrap gap-2">
        {questions.length < 20 && (
          <button type="button" onClick={() => setQuestions((qs) => [...qs, blank()])} className={secondaryButton}>
            Add a question
          </button>
        )}
        {(questions.length > 0 || initial.length > 0) && (
          <button type="button" onClick={save} disabled={pending} className={secondaryButton}>
            {pending ? "Saving…" : "Save quiz"}
          </button>
        )}
      </div>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
    </div>
  );
}
