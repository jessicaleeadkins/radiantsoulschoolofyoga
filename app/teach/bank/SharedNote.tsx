"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { unlinkPlacement } from "@/app/teach/bank/actions";

/** Inside a module's editor: this step comes from the content bank, and where else it is. */
export function SharedNote({
  table,
  itemId,
  bankId,
  elsewhere,
}: {
  table: "lessons" | "assignments";
  itemId: string;
  bankId: string;
  /** The other modules it's in, as short names. */
  elsewhere: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="mt-3 flex flex-col gap-2 rounded-xl bg-sand-light p-3 text-sm">
      <p>
        {elsewhere.length === 0 ? (
          <>From the content bank. Only in this module so far.</>
        ) : (
          <>
            Also in{" "}
            {elsewhere.map((m, i) => (
              <span key={m.id}>
                {i > 0 && (i === elsewhere.length - 1 ? " and " : ", ")}
                <Link href={`/teach/modules/${m.id}`} className="font-medium text-brand underline underline-offset-4">
                  {m.label}
                </Link>
              </span>
            ))}
            . Changes to what students read{table === "lessons" ? " (and the quiz)" : ""} update there too. Order, due date and hours stay per module.
          </>
        )}{" "}
        <Link href={`/teach/bank/${bankId}`} className="text-brand underline underline-offset-4">
          Open in the content bank
        </Link>
      </p>
      {elsewhere.length > 0 &&
        (confirming ? (
          <span className="flex flex-wrap items-center gap-3">
            <span>Change this module&rsquo;s copy on its own from now on?</span>
            <button
              type="button"
              disabled={pending}
              className="min-h-11 font-medium text-brand underline underline-offset-4"
              onClick={() =>
                startTransition(async () => {
                  const r = await unlinkPlacement(table, itemId);
                  if (!r.ok) setError(r.error);
                  router.refresh();
                })
              }
            >
              {pending ? "Unlinking…" : "Yes, unlink"}
            </button>
            <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" className="min-h-11 self-start text-brand underline underline-offset-4" onClick={() => setConfirming(true)}>
            Unlink this module&rsquo;s copy
          </button>
        ))}
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
