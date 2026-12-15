"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { approveRequest, declineRequest, inviteUser } from "@/app/teach/users/actions";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

type AccessRequest = { email: string; full_name: string | null; created_at: string; status: string };

function asked(iso: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }).format(
    new Date(iso),
  );
}

/** "Invite someone": a button that opens the invite form. */
export function InviteForm() {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={mainButton}>
        Invite someone
      </button>
    );
  }
  return <InviteFormBody onClose={() => setOpen(false)} />;
}

function InviteFormBody({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [formKey, setFormKey] = useState(0);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const r = await inviteUser(data);
      if (r.ok) {
        setMessage({ ok: true, text: `Invited. ${String(data.email).trim()} has their sign-in link.` });
        setFormKey((k) => k + 1);
        router.refresh();
      } else setMessage({ ok: false, text: r.error });
    });
  }
  return (
    <form key={formKey} onSubmit={onSubmit} className={`${card} flex w-full flex-col gap-3`}>
      <h2 className="text-lg font-medium">Invite someone</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Email</span>
          <input name="email" type="email" required inputMode="email" autoComplete="off" className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Name (optional)</span>
          <input name="fullName" autoComplete="off" className={field} />
        </label>
      </div>
      <p className="text-sm text-ink/70">They&rsquo;re approved straight away and get an email with their sign-in link.</p>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={mainButton}>
          {pending ? "Inviting…" : "Send invite"}
        </button>
        <button type="button" onClick={onClose} className={secondaryButton}>
          Close
        </button>
      </div>
    </form>
  );
}

export function RequestList({ requests }: { requests: AccessRequest[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string) =>
    startTransition(async () => {
      const r = await fn();
      setMessage(r.ok ? { ok: true, text: done } : { ok: false, text: r.error });
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-2">
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {requests.map((r) => (
          <li key={r.email} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
            <span>
              <span className="block font-medium text-brand">{r.full_name || r.email}</span>
              <span className="text-sm text-ink/70">
                {r.full_name ? `${r.email} · ` : ""}asked {asked(r.created_at)}
                {r.status === "declined" && " · declined"}
              </span>
            </span>
            <span className="flex gap-2">
              <button
                type="button"
                disabled={pending}
                className={secondaryButton}
                onClick={() => run(() => approveRequest(r.email), `Approved. ${r.email} has their sign-in link.`)}
              >
                Approve
              </button>
              {r.status === "pending" && (
                <button
                  type="button"
                  disabled={pending}
                  className={`${secondaryButton} text-red-800`}
                  onClick={() => run(() => declineRequest(r.email), `Declined ${r.email}. No email was sent.`)}
                >
                  Decline
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
