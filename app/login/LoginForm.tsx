"use client";

import { useState, type FormEvent } from "react";
import { requestAccessName, sendSignInLink } from "@/app/login/actions";
import { INVALID_EMAIL, isValidEmail } from "@/lib/email";
import { mainButton } from "@/components/ui";

type State = { status: "idle" | "sending" | "sent" } | { status: "pending"; email: string } | { status: "error"; message: string };

export function LoginForm({ linkError = false }: { linkError?: boolean }) {
  const [state, setState] = useState<State>(
    linkError
      ? { status: "error", message: "That link didn't work or has expired. Please ask for a new one." }
      : { status: "idle" },
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    if (!isValidEmail(email)) {
      setState({ status: "error", message: INVALID_EMAIL });
      return;
    }
    setState({ status: "sending" });
    try {
      const result = await sendSignInLink(formData);
      if (!result.ok) setState({ status: "error", message: result.error });
      else if (result.pending) setState({ status: "pending", email: email.toLowerCase() });
      else setState({ status: "sent" });
    } catch {
      setState({ status: "error", message: "We couldn't send the link. Please try again in a minute." });
    }
  }

  if (state.status === "pending") return <RequestReceived email={state.email} />;

  if (state.status === "sent") {
    return (
      <p role="status" className="rounded-xl bg-sand p-5 text-lg">
        Check your email for your sign-in link.
      </p>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      <label htmlFor="email" className="text-lg font-semibold">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        aria-invalid={state.status === "error" ? true : undefined}
        aria-describedby={state.status === "error" ? "email-error" : undefined}
        className="min-h-12 rounded-xl border-2 border-sand bg-white px-4 text-lg"
      />
      {state.status === "error" && (
        <p id="email-error" role="alert" className="text-lg text-red-800">
          {state.message}
        </p>
      )}
      <button type="submit" disabled={state.status === "sending"} className={mainButton}>
        Email me a sign-in link
      </button>
    </form>
  );
}

/** Shown to someone without an account: their request waits for an admin, and no email is sent yet. */
function RequestReceived({ email }: { email: string }) {
  const [name, setName] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const r = await requestAccessName(email, name);
    if (r.ok) setSaved(name.trim().split(" ")[0]);
    else setError(r.error);
  }

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="rounded-xl bg-sand-light p-5 text-lg">
        Thank you. Your request to join is in. You&rsquo;ll get an email with your sign-in link as soon as it&rsquo;s approved.
      </p>
      {saved ? (
        <p className="text-lg">Thanks, {saved}. We&rsquo;ll be in touch soon.</p>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <label htmlFor="name" className="text-lg font-medium">
            Your name
          </label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            required
            className="min-h-12 rounded-xl border border-sand bg-white px-4 text-lg"
          />
          <p className="text-sm text-ink/70">So we know who&rsquo;s asking.</p>
          {error && (
            <p role="alert" className="text-red-800">
              {error}
            </p>
          )}
          <button type="submit" className={mainButton}>
            Send my name
          </button>
        </form>
      )}
    </div>
  );
}
