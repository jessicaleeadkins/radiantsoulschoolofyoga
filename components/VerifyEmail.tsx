"use client";

import { useState } from "react";
import { sendVerificationLink } from "@/app/app/verify-actions";
import { secondaryButton } from "@/components/ui";

type State = "idle" | "sending" | "sent" | "error";

/** Sends the link that verifies their email, and says what happened. */
export function VerifyEmailButton({ email }: { email: string }) {
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");

  async function send() {
    setState("sending");
    try {
      const result = await sendVerificationLink();
      if (result.ok) return setState("sent");
      setError(result.error);
    } catch {
      setError("We couldn't send the link. Please try again in a minute.");
    }
    setState("error");
  }

  if (state === "sent") {
    return (
      <p role="status" className="text-teal">
        Sent to {email}. Open the link in that email (check spam too).
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={send} disabled={state === "sending"} className={secondaryButton}>
        {state === "sending" ? "Sending…" : "Send link"}
      </button>
      {state === "error" && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}

/** At the top of the app until their email is verified. */
export function VerifyEmailBanner({ email }: { email: string }) {
  return (
    <section aria-labelledby="verify-email" className="mb-6 flex flex-col gap-3 rounded-2xl bg-sand-light p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 id="verify-email" className="font-medium text-brand">
          Please verify your email
        </h2>
        <p className="text-ink/80">So you can reset your password and get class news. We&rsquo;ll send a link to {email}.</p>
      </div>
      <VerifyEmailButton email={email} />
    </section>
  );
}
