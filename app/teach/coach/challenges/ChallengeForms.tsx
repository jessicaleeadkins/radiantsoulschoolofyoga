"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { createChallenge, setChallengePublished } from "@/app/teach/coach/actions";
import { CLASS_LEVELS, POSES, STYLES } from "@/lib/coach";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

const MODES = [
  { value: "cue", label: "Cue a pose" },
  { value: "sequence", label: "Write a sequence" },
  { value: "class", label: "Teach a class (pacing)" },
  { value: "dharma", label: "Dharma talk" },
];

export function ChallengeForm({ cohorts, trainings }: { cohorts: { id: string; name: string }[]; trainings: { code: string; shortName: string }[] }) {
  const router = useRouter();
  const [mode, setMode] = useState("cue");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    const v = (k: string) => String(d.get(k) ?? "");
    start(async () => {
      const r = await createChallenge({
        title: v("title"),
        prompt: v("prompt"),
        mode,
        style: v("style"),
        classLevel: v("classLevel"),
        pose: v("pose"),
        theme: v("theme"),
        audience: v("audience"),
        dueOn: v("dueOn"),
      });
      setMessage(r.ok ? { ok: true, text: "Challenge set. Trainees have been notified." } : { ok: false, text: r.error });
      if (r.ok) {
        form.reset();
        router.refresh();
      }
    });
  }
  return (
    <form onSubmit={onSubmit} className={`${card} flex flex-col gap-3`}>
      <h2 className="text-lg font-medium text-ink">New challenge</h2>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Title</span>
        <input name="title" maxLength={120} placeholder="e.g. Warrior II with one Sanskrit term" className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">What to do</span>
        <textarea
          name="prompt"
          rows={3}
          maxLength={2000}
          placeholder="e.g. Cue Warrior II for beginners. Link every action to the breath, offer one option, and use one Sanskrit term with its English."
          className={`${field} py-3`}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Practice</span>
          <select value={mode} onChange={(e) => setMode(e.target.value)} className={field}>
            {MODES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">For</span>
          <select name="audience" defaultValue={trainings[0]?.code} className={field}>
            {trainings.map((t) => (
              <option key={t.code} value={t.code}>
                Everyone in the {t.shortName}
              </option>
            ))}
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Style</span>
          <select name="style" defaultValue="Hatha" className={field}>
            {STYLES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Class level</span>
          <select name="classLevel" defaultValue="all" className={field}>
            {CLASS_LEVELS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        {mode === "cue" && (
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-brand">Pose</span>
            <input name="pose" list="challenge-poses" className={field} />
            <datalist id="challenge-poses">
              {POSES.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Theme (optional)</span>
          <input name="theme" maxLength={200} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Due (optional)</span>
          <input name="dueOn" type="date" className={field} />
        </label>
      </div>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-teal" : "text-red-800"}`}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
        {pending ? "Setting…" : "Set challenge"}
      </button>
    </form>
  );
}

export function PublishToggle({ id, published }: { id: string; published: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setChallengePublished(id, !published);
          router.refresh();
        })
      }
      className={secondaryButton}
    >
      {published ? "Hide" : "Show"}
    </button>
  );
}
