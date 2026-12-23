"use client";

import { FREE_VIDEO_LIMIT } from "@/lib/rentals";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { addLibraryClass, setLibraryPublished, updateLibraryClass } from "@/app/teach/content/actions";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

type LibraryRow = {
  id: string;
  title: string;
  url: string;
  description: string | null;
  style: string | null;
  duration_minutes: number | null;
  access: string;
  published: boolean;
};

export function AddLibraryClassForm({ freeCount }: { freeCount: number }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [formKey, setFormKey] = useState(0);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const r = await addLibraryClass(data);
      if (r.ok) {
        setMessage({ ok: true, text: "Added to the library." });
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
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">YouTube link</span>
        <input name="url" type="url" required inputMode="url" placeholder="https://youtu.be/…" className={field} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Style (optional)</span>
          <input name="style" placeholder="Hatha, Vinyasa, Yin, Restorative…" className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Length in minutes (optional)</span>
          <input name="durationMinutes" type="number" min={1} max={300} className={field} />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Description (optional)</span>
        <textarea name="description" rows={3} className={`${field} py-3`} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Who can watch</span>
        <select name="access" defaultValue="members" className={field}>
          <option value="members">Members only (free accounts can watch for 48 hours or buy it)</option>
          <option value="free" disabled={freeCount >= FREE_VIDEO_LIMIT}>
            Free with an account{freeCount >= FREE_VIDEO_LIMIT ? " (all 5 free spots used)" : ""}
          </option>
        </select>
        <span className="text-xs text-ink/60">
          {freeCount} of {FREE_VIDEO_LIMIT} free videos used.
        </span>
      </label>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className={mainButton}>
        {pending ? "Adding…" : "Add class"}
      </button>
    </form>
  );
}

function EditClass({ c, freeCount }: { c: LibraryRow; freeCount: number }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const r = await updateLibraryClass(c.id, data);
      setMessage(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  return (
    <details className="w-full">
      <summary className="cursor-pointer text-sm text-brand underline-offset-4 hover:underline">Edit</summary>
      <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Title</span>
          <input name="title" required defaultValue={c.title} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">YouTube link</span>
          <input name="url" type="url" required inputMode="url" defaultValue={c.url} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Summary</span>
          <textarea name="description" rows={2} defaultValue={c.description ?? ""} className={`${field} py-3`} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-brand">Length in minutes</span>
            <input name="durationMinutes" type="number" min={1} max={300} defaultValue={c.duration_minutes ?? ""} className={field} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-brand">Style</span>
            <input name="style" defaultValue={c.style ?? ""} className={field} />
          </label>
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Who can watch</span>
          <select name="access" defaultValue={c.access} className={field}>
            <option value="members">Members only (free accounts can watch for 48 hours or buy it)</option>
            <option value="free" disabled={c.access !== "free" && freeCount >= FREE_VIDEO_LIMIT}>
              Free with an account{c.access !== "free" && freeCount >= FREE_VIDEO_LIMIT ? " (all 5 free spots used)" : ""}
            </option>
          </select>
        </label>
        {message && (
          <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
            {message.text}
          </p>
        )}
        <button type="submit" disabled={pending} className={`${secondaryButton} self-start`}>
          {pending ? "Saving…" : "Save changes"}
        </button>
      </form>
    </details>
  );
}

export function LibraryList({ classes }: { classes: LibraryRow[] }) {
  const freeCount = classes.filter((c) => c.access === "free").length;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  if (classes.length === 0) return <p>No classes yet.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {classes.map((c) => (
        <li key={c.id} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
          <span>
            <span className="font-medium text-brand">{c.title}</span>
            <span className="block text-sm text-ink/70">
              {[c.style, c.duration_minutes ? `${c.duration_minutes} min` : "No length yet", c.access === "free" ? "Free with an account" : "Members only", c.published ? "Showing" : "Hidden"]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          <button
            type="button"
            disabled={pending}
            className={secondaryButton}
            onClick={() =>
              startTransition(async () => {
                await setLibraryPublished(c.id, !c.published);
                router.refresh();
              })
            }
          >
            {c.published ? "Hide" : "Show"}
          </button>
          <EditClass c={c} freeCount={freeCount} />
        </li>
      ))}
    </ul>
  );
}
