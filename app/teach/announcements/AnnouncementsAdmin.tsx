"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { deleteAnnouncement, postAnnouncement, setAnnouncementPublished, updateAnnouncement } from "@/app/teach/community/actions";
import { AUDIENCE_LABEL } from "@/lib/community";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

type Row = { id: string; title: string; body: string; link_url: string | null; audience: string; published: boolean; created_at: string };

function AnnouncementFields({ a }: { a?: Row }) {
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Title</span>
        <input name="title" required defaultValue={a?.title} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Message</span>
        <textarea name="body" required rows={5} defaultValue={a?.body} className={`${field} py-3`} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Link (optional)</span>
        <input name="linkUrl" type="url" inputMode="url" placeholder="https://…" defaultValue={a?.link_url ?? ""} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Who sees it</span>
        <select name="audience" defaultValue={a?.audience ?? "everyone"} className={field}>
          {Object.entries(AUDIENCE_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

function EditAnnouncement({ a }: { a: Row }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const r = await updateAnnouncement(a.id, data);
      setMessage(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  return (
    <details className="w-full">
      <summary className="cursor-pointer text-sm text-brand underline-offset-4 hover:underline">Edit</summary>
      <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-4">
        <AnnouncementFields a={a} />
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

export function PostAnnouncementForm() {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [formKey, setFormKey] = useState(0);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const r = await postAnnouncement(data);
      if (r.ok) {
        setMessage({ ok: true, text: "Posted." });
        setFormKey((k) => k + 1);
        router.refresh();
      } else setMessage({ ok: false, text: r.error });
    });
  }

  return (
    <form key={formKey} onSubmit={onSubmit} className={`${card} flex flex-col gap-4`}>
      <AnnouncementFields />
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className={mainButton}>
        {pending ? "Posting…" : "Post announcement"}
      </button>
    </form>
  );
}

export function AnnouncementList({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  if (rows.length === 0) return <p>No announcements yet.</p>;
  const run = (fn: () => Promise<unknown>) =>
    startTransition(async () => {
      await fn();
      router.refresh();
    });
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((a) => (
        <li key={a.id} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
          <span>
            <span className="font-medium text-brand">{a.title}</span>
            <span className="block text-sm text-ink/70">
              {AUDIENCE_LABEL[a.audience]} · {a.published ? "Showing" : "Hidden"}
            </span>
          </span>
          <span className="flex gap-2">
            <button type="button" disabled={pending} className={secondaryButton} onClick={() => run(() => setAnnouncementPublished(a.id, !a.published))}>
              {a.published ? "Hide" : "Show"}
            </button>
            <button
              type="button"
              disabled={pending}
              className={`${secondaryButton} border-red-800 text-red-800`}
              aria-label={`Delete ${a.title}`}
              onClick={() => run(() => deleteAnnouncement(a.id))}
            >
              Delete
            </button>
          </span>
          <EditAnnouncement a={a} />
        </li>
      ))}
    </ul>
  );
}
