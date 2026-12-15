"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { updateModule } from "@/app/teach/content/actions";
import { field, secondaryButton } from "@/components/ui";

/** A module's title, description (shown at the top of the module for students) and open date. */
export function ModuleDetailsForm({
  moduleId,
  title,
  description,
  opensOn,
}: {
  moduleId: string;
  title: string;
  description: string | null;
  opensOn: string | null;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setMessage(null);
    startTransition(async () => {
      const r = await updateModule(moduleId, data);
      setMessage(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Title</span>
        <input name="title" required maxLength={120} defaultValue={title} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Description</span>
        <textarea name="description" rows={4} maxLength={1000} defaultValue={description ?? ""} className={`${field} py-3`} />
        <span className="text-sm text-ink/70">Students see this at the top of the module.</span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Opens on</span>
        <input name="opensOn" type="date" defaultValue={opensOn ?? ""} className={`${field} sm:max-w-xs`} />
        <span className="text-sm text-ink/70">Leave it empty to keep the module closed.</span>
      </label>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${secondaryButton} self-start`}>
        {pending ? "Saving…" : "Save details"}
      </button>
    </form>
  );
}
