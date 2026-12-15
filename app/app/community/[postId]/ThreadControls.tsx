"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { createReply, deletePost, deleteReply, setPinned } from "@/app/app/community/actions";
import { field, mainButton, secondaryButton } from "@/components/ui";

export function ReplyForm({ postId }: { postId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const r = await createReply(postId, body);
      if (r.ok) {
        setBody("");
        setError(null);
        router.refresh();
      } else setError(r.error);
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Your reply</span>
        <textarea required rows={3} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} className={`${field} py-3`} />
      </label>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
        {pending ? "Sending…" : "Reply"}
      </button>
    </form>
  );
}

export function PostControls({ postId, canDelete, isStaff, pinned }: { postId: string; canDelete: boolean; isStaff: boolean; pinned: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  if (!canDelete && !isStaff) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {isStaff && (
        <button
          type="button"
          disabled={pending}
          className={secondaryButton}
          onClick={() =>
            startTransition(async () => {
              await setPinned(postId, !pinned);
              router.refresh();
            })
          }
        >
          {pinned ? "Unpin" : "Pin to top"}
        </button>
      )}
      {canDelete &&
        (confirming ? (
          <>
            <button
              type="button"
              disabled={pending}
              className={`${secondaryButton} border-red-800 text-red-800`}
              onClick={() =>
                startTransition(async () => {
                  const r = await deletePost(postId);
                  if (r.ok) router.push("/app/community");
                })
              }
            >
              Yes, delete it
            </button>
            <button type="button" className={secondaryButton} onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </>
        ) : (
          <button type="button" className={`${secondaryButton} text-red-800`} onClick={() => setConfirming(true)}>
            Delete question
          </button>
        ))}
    </div>
  );
}

export function DeleteReplyButton({ replyId, postId }: { replyId: string; postId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="text-sm text-red-800 underline-offset-4 hover:underline"
      onClick={() =>
        startTransition(async () => {
          await deleteReply(replyId, postId);
          router.refresh();
        })
      }
    >
      Delete
    </button>
  );
}
