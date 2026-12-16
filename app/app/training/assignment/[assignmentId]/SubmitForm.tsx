"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { submitAssignment } from "@/app/app/training/actions";
import { countWords } from "@/lib/words";
import { field, mainButton } from "@/components/ui";

export function SubmitForm({
  assignmentId,
  revision,
  kind,
  minWords,
  maxWords,
}: {
  assignmentId: string;
  revision: boolean;
  kind: "essay" | "reading";
  minWords: number | null;
  maxWords: number | null;
}) {
  const router = useRouter();
  const [requestId, setRequestId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setRequestId(crypto.randomUUID()), []);

  const words = countWords(text);
  const short = minWords !== null && words < minWords;
  const long = maxWords !== null && words > maxWords;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !requestId) return;
    setSending(true);
    setError(null);
    try {
      const result = await submitAssignment({ assignmentId, body: text, requestId });
      if (result.ok) router.refresh();
      else setError(result.error);
    } catch {
      setError("We couldn't send that. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const label =
    kind === "reading" ? (revision ? "Your revised takeaway" : "Your takeaway") : revision ? "Your revised essay" : "Your essay";

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label htmlFor="body" className="text-lg font-semibold text-brand">
        {label}
      </label>
      <textarea
        id="body"
        name="body"
        rows={kind === "reading" ? 6 : 14}
        required
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-describedby="word-count"
        className={`${field} py-3`}
      />
      <p id="word-count" aria-live="polite" className={short ? "text-ink/70" : long ? "font-medium text-red-800" : "text-teal"}>
        {words} {words === 1 ? "word" : "words"}
        {minWords && maxWords
          ? ` · ${minWords.toLocaleString("en-US")}–${maxWords.toLocaleString("en-US")}`
          : minWords
            ? ` · at least ${minWords}`
            : maxWords
              ? ` · up to ${maxWords.toLocaleString("en-US")}`
              : ""}
        {long ? ` · please trim ${(words - (maxWords ?? 0)).toLocaleString("en-US")} to send` : ""}
      </p>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button type="submit" disabled={sending || !requestId || long} className={mainButton}>
        {sending ? "Sending…" : "Send to my teacher"}
      </button>
    </form>
  );
}
