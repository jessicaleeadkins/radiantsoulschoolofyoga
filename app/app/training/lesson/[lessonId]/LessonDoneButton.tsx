"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setLessonDone } from "@/app/app/training/actions";
import { mainButton } from "@/components/ui";

export function LessonDoneButton({ lessonId, done, nextHref }: { lessonId: string; done: boolean; nextHref: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle(value: boolean) {
    setError(null);
    startTransition(async () => {
      const result = await setLessonDone(lessonId, value);
      if (!result.ok) setError(result.error);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start gap-3">
      {done ? (
        <>
          <p role="status" className="font-medium text-teal">
            ✓ Done
          </p>
          <Link href={nextHref} className={mainButton}>
            Next
          </Link>
          <button type="button" disabled={pending} onClick={() => toggle(false)} className="text-brand underline underline-offset-4">
            Mark as not done
          </button>
        </>
      ) : (
        <button type="button" disabled={pending} onClick={() => toggle(true)} className={mainButton}>
          {pending ? "Saving…" : "Mark as done"}
        </button>
      )}
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
