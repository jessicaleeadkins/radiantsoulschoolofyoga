"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { addContent } from "@/app/teach/content/actions";
import { card, field, mainButton } from "@/components/ui";

type ModuleOption = { id: string; program: string; number: number; title: string };

const TYPES = [
  { value: "youtube", label: "YouTube video" },
  { value: "canva", label: "Canva lecture" },
  { value: "reading", label: "Reading" },
  { value: "link", label: "Other link" },
  { value: "assignment", label: "Assignment" },
] as const;
type ContentType = (typeof TYPES)[number]["value"];

export function AddContentForm({ modules }: { modules: ModuleOption[] }) {
  const router = useRouter();
  const [type, setType] = useState<ContentType>("youtube");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [formKey, setFormKey] = useState(0);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setMessage(null);
    startTransition(async () => {
      const result = await addContent({ ...data, type });
      if (result.ok) {
        setMessage({ ok: true, text: "Published. Students see it once its module is open." });
        setFormKey((k) => k + 1);
        router.refresh();
      } else setMessage({ ok: false, text: result.error });
    });
  }

  const needsUrl = type === "youtube" || type === "canva" || type === "link";

  return (
    <form key={formKey} onSubmit={onSubmit} className={`${card} flex flex-col gap-4`}>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Module</span>
        <select name="moduleId" required className={field} defaultValue="">
          <option value="" disabled>
            Pick a module
          </option>
          {(["200HR", "300HR"] as const).map((p) => (
            <optgroup key={p} label={p === "200HR" ? "Radiance (200HR)" : "Embodiment (300HR)"}>
              {modules
                .filter((m) => m.program === p)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    Module {m.number}: {m.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium text-brand">What are you adding?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {TYPES.map((t) => (
            <label
              key={t.value}
              className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border-2 border-sand bg-white px-3 has-[:checked]:border-brand has-[:checked]:bg-sand-light"
            >
              <input type="radio" name="kindChoice" checked={type === t.value} onChange={() => setType(t.value)} className="h-5 w-5 accent-brand" />
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Title</span>
        <input name="title" required className={field} />
      </label>

      {needsUrl && (
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Link</span>
          <input name="url" type="url" required inputMode="url" placeholder={type === "canva" ? "https://canva.link/…" : "https://"} className={field} />
          {type === "canva" && <span className="text-sm text-ink/70">In Canva: Share → anyone with the link can view → copy link.</span>}
        </label>
      )}

      {type === "reading" && (
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Reading text</span>
          <textarea name="body" rows={8} required className={`${field} py-3`} />
        </label>
      )}

      {type === "assignment" ? (
        <>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-brand">Instructions</span>
            <textarea name="instructions" rows={6} className={`${field} py-3`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-brand">Due date (optional)</span>
            <input name="dueOn" type="date" className={field} />
          </label>
        </>
      ) : (
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Content note (optional)</span>
          <input name="contentNote" placeholder="For example: breath retention, discussion of trauma" className={field} />
          <span className="text-sm text-ink/70">Students see this first and can choose to come back later.</span>
        </label>
      )}

      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className={mainButton}>
        {pending ? "Publishing…" : "Publish"}
      </button>
    </form>
  );
}
