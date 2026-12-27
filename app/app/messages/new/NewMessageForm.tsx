"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { startMessage } from "@/app/app/messages/actions";
import { field, mainButton, muted } from "@/components/ui";

export type Option = { value: string; label: string };
export type OptionGroup = { label: string; options: Option[] };

export function NewMessageForm({ groups, chosen, staff, note }: { groups: OptionGroup[]; chosen: string; staff: boolean; note: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const nobody = groups.every((g) => g.options.length === 0);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const r = await startMessage(data);
      if (!r.ok) setError(r.error);
      else if (r.id) router.push(`/app/messages/${r.id}`);
      else router.push(`/app/messages?sent=${r.count}`);
    });
  }

  if (nobody) {
    return <p className="text-ink/80">{staff ? "There's no one to write to yet." : "There are no teachers to write to yet."}</p>;
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">To</span>
        <select name="to" required defaultValue={chosen} className={field}>
          <option value="" disabled>
            {staff ? "Choose a person or a group" : "Choose a teacher"}
          </option>
          {groups
            .filter((g) => g.options.length > 0)
            .map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </optgroup>
            ))}
        </select>
        {staff && <span className={muted}>A group message reaches each person privately; their replies come only to you.</span>}
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Subject</span>
        <input name="subject" required maxLength={120} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Message</span>
        <textarea name="body" required rows={7} maxLength={5000} className={`${field} py-3`} />
      </label>
      <p className={muted}>{note}</p>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
        {pending ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
