"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { addLiveClass, addRecording, deleteLiveClass } from "@/app/teach/community/actions";
import { ACCESS_LABEL } from "@/lib/community";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

export type AdminClass = {
  id: string;
  title: string;
  when: string;
  access: string;
  joinUrl: string | null;
  past: boolean;
  hasRecording: boolean;
};

export function AddLiveClassForm() {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [formKey, setFormKey] = useState(0);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const r = await addLiveClass(data);
      if (r.ok) {
        setMessage({ ok: true, text: "Added to the schedule." });
        setFormKey((k) => k + 1);
        router.refresh();
      } else setMessage({ ok: false, text: r.error });
    });
  }

  return (
    <form key={formKey} onSubmit={onSubmit} className={`${card} flex flex-col gap-4`}>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Class title</span>
        <input name="title" required className={field} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Day and time (Eastern)</span>
          <input name="startsAt" type="datetime-local" required className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Length in minutes</span>
          <input name="durationMinutes" type="number" min={5} max={300} defaultValue={60} required className={field} />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Class link (Zoom, YouTube Live…)</span>
        <input name="joinUrl" type="url" required inputMode="url" placeholder="https://…" className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Who can join</span>
        <select name="access" defaultValue="members" className={field}>
          {Object.entries(ACCESS_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Description (optional)</span>
        <textarea name="description" rows={3} className={`${field} py-3`} />
      </label>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className={mainButton}>
        {pending ? "Adding…" : "Add live class"}
      </button>
    </form>
  );
}

function RecordingForm({ classId, title }: { classId: string; title: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const url = String(new FormData(event.currentTarget).get("url") ?? "");
    startTransition(async () => {
      const r = await addRecording(classId, url);
      if (r.ok) router.refresh();
      else setError(r.error);
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex w-full flex-col gap-2 sm:flex-row sm:items-end">
      <label className="flex flex-1 flex-col gap-1">
        <span className="text-sm font-medium text-brand">Recording (YouTube link) for {title}</span>
        <input name="url" type="url" required inputMode="url" placeholder="https://youtu.be/…" className={field} />
      </label>
      <button type="submit" disabled={pending} className={secondaryButton}>
        {pending ? "Adding…" : "Add recording"}
      </button>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </form>
  );
}

export function LiveClassList({ classes }: { classes: AdminClass[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  if (classes.length === 0) return <p>Nothing here.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {classes.map((c) => (
        <li key={c.id} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
          <span>
            <span className="font-medium text-brand">{c.title}</span>
            <span className="block text-sm text-ink/70">
              {c.when} · {c.access === "free" ? "Free" : "Members"}
              {c.hasRecording && " · Recording in the library"}
            </span>
            {c.joinUrl && !c.past && (
              <a href={c.joinUrl} className="text-sm text-brand underline">
                {c.joinUrl}
              </a>
            )}
          </span>
          {!c.past && (
            <button
              type="button"
              disabled={pending}
              className={`${secondaryButton} border-red-800 text-red-800`}
              aria-label={`Delete ${c.title}`}
              onClick={() =>
                startTransition(async () => {
                  await deleteLiveClass(c.id);
                  router.refresh();
                })
              }
            >
              Delete
            </button>
          )}
          {c.past && !c.hasRecording && <RecordingForm classId={c.id} title={c.title} />}
        </li>
      ))}
    </ul>
  );
}
