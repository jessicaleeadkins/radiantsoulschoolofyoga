"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { createPost } from "@/app/app/community/actions";
import { field, mainButton } from "@/components/ui";

export function NewPostForm({ school, space }: { school: boolean; space: "school" | "everyone" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const r = await createPost(data);
      if (r.ok) router.push(`/app/community/${r.id}`);
      else setError(r.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Title</span>
        <input name="title" required maxLength={200} placeholder="How do I cue a modification for wrists?" className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Your question</span>
        <textarea name="body" required rows={6} maxLength={5000} className={`${field} py-3`} />
      </label>
      {school ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-medium text-brand">Where to post</legend>
          <label className="flex items-center gap-3">
            <input type="radio" name="space" value="school" defaultChecked={space === "school"} className="h-5 w-5 accent-brand" />
            School: students, alumni and teachers
          </label>
          <label className="flex items-center gap-3">
            <input type="radio" name="space" value="everyone" defaultChecked={space === "everyone"} className="h-5 w-5 accent-brand" />
            Everyone in the Radiant Soul community
          </label>
        </fieldset>
      ) : (
        <input type="hidden" name="space" value="everyone" />
      )}
      <label className="flex items-start gap-3 rounded-xl bg-sand-light p-4">
        <input type="checkbox" name="private" className="mt-1 h-5 w-5 accent-brand" />
        <span>
          <span className="block font-medium">Keep it private</span>
          <span className="text-sm text-ink/70">Only teachers will see your question and reply to you.</span>
        </span>
      </label>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className={mainButton}>
        {pending ? "Posting…" : "Post question"}
      </button>
    </form>
  );
}
