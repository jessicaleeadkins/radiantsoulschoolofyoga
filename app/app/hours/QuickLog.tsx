"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { logPractice } from "@/app/app/log/actions";
import { LOG_KINDS } from "@/lib/practice";
import { shiftDate } from "@/lib/school";
import { card, field, mainButton } from "@/components/ui";

const LENGTHS = ["15", "30", "45", "60", "90"] as const;

const chip =
  "inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 border-sand bg-white px-4 text-base has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent has-[:focus-visible]:ring-offset-2";

function Chip({ name, value, checked, onChange, children }: { name: string; value: string; checked: boolean; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <label className={chip}>
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} className="sr-only" />
      {children}
    </label>
  );
}

function Group({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium uppercase tracking-wide text-accent">{legend}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

/** Log a practice in two taps: what you did and how long. Today unless you say otherwise. */
export function QuickLog({ today, preview = false }: { today: string; preview?: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<string>(LOG_KINDS[0].value);
  const [length, setLength] = useState<string>("");
  const [otherMinutes, setOtherMinutes] = useState("");
  const [when, setWhen] = useState<"today" | "yesterday" | "earlier">("today");
  const [earlierDate, setEarlierDate] = useState(shiftDate(today, -2));
  const [note, setNote] = useState("");
  const [showDay, setShowDay] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // One id per entry: a double-tap sends the same id and is saved once.
  useEffect(() => {
    if (!requestId) setRequestId(crypto.randomUUID());
  }, [requestId]);

  const minutes = length === "other" ? otherMinutes.trim() : length;
  const loggedOn = when === "today" ? today : when === "yesterday" ? shiftDate(today, -1) : earlierDate;
  const kindLabel = LOG_KINDS.find((k) => k.value === kind)?.label ?? "practice";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !requestId || !minutes) return;
    if (preview) {
      // Teachers try the log exactly as students see it; nothing is saved.
      setMessage({ ok: true, text: `Preview: a student's ${minutes} min of ${kindLabel.toLowerCase()} would be saved here and sent to a teacher to confirm.` });
      return;
    }
    setSubmitting(true);
    setMessage(null);
    try {
      const result = await logPractice({ kind, minutes, loggedOn, note: note || undefined, requestId });
      if (result.ok) {
        setMessage({ ok: true, text: `${minutes} min of ${kindLabel.toLowerCase()} logged. A teacher will confirm it soon.` });
        setLength("");
        setOtherMinutes("");
        setNote("");
        setWhen("today");
        setShowDay(false);
        setShowNote(false);
        setRequestId(null);
        router.refresh();
      } else setMessage({ ok: false, text: result.error });
    } catch {
      setMessage({ ok: false, text: "We couldn't save that. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form id="log-practice" onSubmit={onSubmit} aria-labelledby="quicklog-heading" className={`${card} flex flex-col gap-4`}>
      <h2 id="quicklog-heading" className="text-lg font-medium">
        Log a practice
      </h2>

      <Group legend="What">
        {LOG_KINDS.map((k) => (
          <Chip key={k.value} name="kind" value={k.value} checked={kind === k.value} onChange={setKind}>
            {k.label}
          </Chip>
        ))}
      </Group>

      <Group legend="How long">
        {LENGTHS.map((m) => (
          <Chip key={m} name="length" value={m} checked={length === m} onChange={setLength}>
            {m} min
          </Chip>
        ))}
        <Chip name="length" value="other" checked={length === "other"} onChange={setLength}>
          Other
        </Chip>
      </Group>
      {length === "other" && (
        <label className="flex items-center gap-3">
          <span className="font-medium">Minutes</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            required
            value={otherMinutes}
            onChange={(e) => setOtherMinutes(e.target.value)}
            className={`${field} w-32`}
          />
        </label>
      )}

      <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink/70">
        <span className="font-medium text-ink">{when === "today" ? "Today" : when === "yesterday" ? "Yesterday" : loggedOn}</span>
        <span aria-hidden="true">·</span>
        <button type="button" aria-expanded={showDay} onClick={() => setShowDay((v) => !v)} className="text-brand underline underline-offset-4">
          Change day
        </button>
        <span aria-hidden="true">·</span>
        <button type="button" aria-expanded={showNote} onClick={() => setShowNote((v) => !v)} className="text-brand underline underline-offset-4">
          Add a note
        </button>
      </p>
      {showDay && (
        <Group legend="When">
          <Chip name="when" value="today" checked={when === "today"} onChange={() => setWhen("today")}>
            Today
          </Chip>
          <Chip name="when" value="yesterday" checked={when === "yesterday"} onChange={() => setWhen("yesterday")}>
            Yesterday
          </Chip>
          <Chip name="when" value="earlier" checked={when === "earlier"} onChange={() => setWhen("earlier")}>
            Earlier
          </Chip>
        </Group>
      )}
      {showDay && when === "earlier" && (
        <label className="flex items-center gap-3">
          <span className="font-medium">Date</span>
          <input type="date" required max={today} value={earlierDate} onChange={(e) => setEarlierDate(e.target.value)} className={field} />
        </label>
      )}
      {showNote && (
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Note</span>
          <textarea rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className={`${field} py-3`} />
        </label>
      )}

      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "rounded-xl bg-sand-light p-3 text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}

      <button type="submit" disabled={submitting || !requestId || !minutes} className={mainButton}>
        {submitting ? "Saving…" : minutes ? `Log ${minutes} min` : "Log practice"}
      </button>
    </form>
  );
}
