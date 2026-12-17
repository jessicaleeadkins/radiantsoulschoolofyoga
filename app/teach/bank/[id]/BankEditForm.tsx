"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { updateBankItem } from "@/app/teach/bank/actions";
import { PromptsEditor } from "@/app/teach/content/PromptsEditor";
import { field, mainButton } from "@/components/ui";
import type { Prompt } from "@/lib/guided";

type Item = {
  id: string;
  /** youtube, canva, link, reading (lessons) or assignment. */
  type: string;
  assignmentKind: string;
  title: string;
  url: string | null;
  body: string | null;
  summary: string | null;
  instructions: string;
  minWords: number | null;
  maxWords: number | null;
  prompts: Prompt[];
  credit: number;
  contentNote: string | null;
};

/** What students read, edited once for every module the item is placed in. */
export function BankEditForm({ item }: { item: Item }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const r = await updateBankItem(item.id, { ...data, type: item.type, assignmentKind: item.assignmentKind });
      setMessage(r.ok ? { ok: true, text: "Saved everywhere it's placed." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  const isAssignment = item.type === "assignment";
  const guided = item.assignmentKind === "guided";
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Title</span>
        <input name="title" required maxLength={200} defaultValue={item.title} className={field} />
      </label>
      {!isAssignment && item.type !== "reading" && (
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">{item.type === "youtube" ? "YouTube link" : item.type === "canva" ? "Canva link" : "Link"}</span>
          <input name="url" type="url" required inputMode="url" defaultValue={item.url ?? ""} className={field} />
        </label>
      )}
      {item.type === "reading" && (
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Reading text</span>
          <textarea name="body" required rows={10} defaultValue={item.body ?? ""} className={`${field} py-3`} />
        </label>
      )}
      {!isAssignment && (
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Brief description (optional)</span>
          <textarea name="summary" rows={4} defaultValue={item.summary ?? ""} className={`${field} py-3`} />
        </label>
      )}
      {isAssignment && (
        <>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-brand">
              {item.assignmentKind === "essay"
                ? "Essay prompt"
                : item.assignmentKind === "guided"
                  ? "Introduction (optional)"
                  : "What to read, and what to send back"}
            </span>
            <textarea name="instructions" rows={guided ? 4 : 10} defaultValue={item.instructions} className={`${field} py-3`} />
          </label>
          {guided && <PromptsEditor initial={item.prompts} />}
          <div className="grid gap-3 sm:grid-cols-3">
            {!guided && (
              <>
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-brand">Min words</span>
                  <input name="minWords" type="number" min={1} defaultValue={item.minWords ?? ""} className={field} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-brand">Max words</span>
                  <input name="maxWords" type="number" min={1} max={20000} defaultValue={item.maxWords ?? ""} className={field} />
                </label>
              </>
            )}
            <label className="flex flex-col gap-1">
              <span className="font-medium text-brand">Credit for new modules</span>
              <input name="creditMinutes" type="number" min={0} max={600} defaultValue={item.credit} className={field} />
            </label>
          </div>
          <p className="-mt-2 text-sm text-ink/70">Credit and hours category are set in each module, since each training counts hours its own way.</p>
        </>
      )}
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Content note (optional)</span>
        <input name="contentNote" defaultValue={item.contentNote ?? ""} className={field} />
      </label>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
        {pending ? "Saving…" : "Save everywhere"}
      </button>
    </form>
  );
}
