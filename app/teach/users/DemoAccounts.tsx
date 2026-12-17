"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setUpDemoAccounts } from "@/app/teach/users/demo-actions";
import { card, secondaryButton } from "@/components/ui";

type Demo = { id: string; name: string; detail: string };

/** Demo accounts for trainings and demos: view as one, and everything works and saves. */
export function DemoAccounts({ demos, missing, ready }: { demos: Demo[]; missing: number; ready: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <section aria-labelledby="demo-heading" className="flex flex-col gap-3">
      <div>
        <h2 id="demo-heading" className="text-lg font-medium">
          Demo accounts
        </h2>
        <p className="text-sm text-ink/70">
          For trainings and demos. View as one and everything works and saves. They never get email and aren&rsquo;t counted with real students.
        </p>
      </div>
      {demos.length > 0 && (
        <ul className={`${card} flex flex-col divide-y divide-sand-light p-0`}>
          {demos.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <span>
                <span className="block font-medium text-brand">{d.name}</span>
                <span className="text-sm text-ink/60">{d.detail}</span>
              </span>
              <form action="/view-as/start" method="post">
                <input type="hidden" name="targetId" value={d.id} />
                <input type="hidden" name="returnTo" value="/teach/users" />
                <button type="submit" className={secondaryButton}>
                  View as
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      {missing > 0 && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={pending || !ready}
            onClick={() =>
              startTransition(async () => {
                const r = await setUpDemoAccounts();
                setMessage(r.ok ? { ok: true, text: `Made ${r.made} demo ${r.made === 1 ? "account" : "accounts"}.` } : { ok: false, text: r.error });
                if (r.ok) router.refresh();
              })
            }
            className={`${secondaryButton} self-start`}
          >
            {pending ? "Setting up…" : demos.length ? `Add the ${missing} missing demo ${missing === 1 ? "account" : "accounts"}` : "Set up demo accounts"}
          </button>
          {!ready && (
            <p className="text-sm text-ink/70">This needs your Supabase secret key in Vercel as SUPABASE_SECRET_KEY (Settings → Environment Variables) first.</p>
          )}
        </div>
      )}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
    </section>
  );
}
