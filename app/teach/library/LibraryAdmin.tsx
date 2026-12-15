"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { addLibraryClass, setLibraryPublished } from "@/app/teach/content/actions";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

type LibraryRow = { id: string; title: string; style: string | null; duration_minutes: number | null; access: string; published: boolean };

export function AddLibraryClassForm() {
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
          <option value="members">Members, trainees and alumni</option>
          <option value="free">Everyone with an account (free)</option>
        </select>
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

export function LibraryList({ classes }: { classes: LibraryRow[] }) {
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
              {[c.style, c.duration_minutes ? `${c.duration_minutes} min` : null, c.access === "free" ? "Free" : "Members", c.published ? "Showing" : "Hidden"]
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
        </li>
      ))}
    </ul>
  );
}
