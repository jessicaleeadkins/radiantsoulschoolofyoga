"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { submitQuiz } from "@/app/app/training/actions";
import { card, mainButton, secondaryButton } from "@/components/ui";

type Question = { id: string; prompt: string; options: string[] };
type Outcome = { score: number; total: number; passed: boolean; wrong: string[] };

/** A short check on the lecture. 80% or more passes, marks the lecture done and opens the next lesson. */
export function LectureQuiz({ lessonId, questions, passed, nextHref }: { lessonId: string; questions: Question[]; passed: boolean; nextHref: string }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [formKey, setFormKey] = useState(0);

  if (passed && !outcome) {
    return (
      <section aria-labelledby="quiz-heading" className={`${card} flex flex-col gap-3`}>
        <h2 id="quiz-heading" className="text-lg font-medium">
          Quick quiz
        </h2>
        <p className="text-teal">✓ You&rsquo;ve passed this quiz.</p>
        <Link href={nextHref} className={`${mainButton} self-start`}>
          Next lesson
        </Link>
      </section>
    );
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (answers.some((a) => a === null)) {
      setError("Answer every question, then check your answers.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const r = await submitQuiz(lessonId, answers as number[]);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setOutcome(r);
      if (r.passed) router.refresh();
    });
  }

  function tryAgain() {
    setOutcome(null);
    setAnswers(questions.map(() => null));
    setFormKey((k) => k + 1);
  }

  const wrong = new Set(outcome?.wrong ?? []);

  return (
    <section aria-labelledby="quiz-heading" className={`${card} flex flex-col gap-4`}>
      <div>
        <h2 id="quiz-heading" className="text-lg font-medium">
          Quick quiz
        </h2>
        <p className="text-sm text-ink/70">
          {questions.length} questions. Pass with 80% to open the next lesson. You can try as many times as you like.
        </p>
      </div>
      <form key={formKey} onSubmit={onSubmit} className="flex flex-col gap-5">
        {questions.map((q, qi) => (
          <fieldset
            key={q.id}
            disabled={Boolean(outcome)}
            className={`flex flex-col gap-2 rounded-xl p-3 ${outcome && wrong.has(q.id) ? "bg-accent/10 ring-1 ring-accent" : ""}`}
          >
            <legend className="mb-1 font-medium">
              {qi + 1}. {q.prompt}
            </legend>
            {q.options.map((o, oi) => (
              <label key={oi} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-cream">
                <input
                  type="radio"
                  name={`q-${q.id}`}
                  checked={answers[qi] === oi}
                  onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
                  className="h-5 w-5 accent-brand"
                />
                {o}
              </label>
            ))}
            {outcome && wrong.has(q.id) && <p className="text-sm text-accent">Revisit this one</p>}
          </fieldset>
        ))}

        {error && (
          <p role="alert" className="text-red-800">
            {error}
          </p>
        )}

        {outcome ? (
          outcome.passed ? (
            <div className="flex flex-col items-start gap-3">
              <p role="status" className="font-medium text-teal">
                ✓ You passed: {outcome.score} of {outcome.total}. The next lesson is open.
              </p>
              <Link href={nextHref} className={mainButton}>
                Next lesson
              </Link>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-3">
              <p role="status" className="font-medium">
                {outcome.score} of {outcome.total}. You need 80% to pass. Look back at the highlighted questions in the lecture,
                then try again.
              </p>
              <button type="button" onClick={tryAgain} className={secondaryButton}>
                Try again
              </button>
            </div>
          )
        ) : (
          <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
            {pending ? "Checking…" : "Check my answers"}
          </button>
        )}
      </form>
    </section>
  );
}
