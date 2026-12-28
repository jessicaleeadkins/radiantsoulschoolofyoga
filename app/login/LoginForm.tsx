"use client";

import { useState, type FormEvent } from "react";
import { requestAccessName, resetPassword, sendSignInLink, signInWithPassword } from "@/app/login/actions";
import { INVALID_EMAIL, isValidEmail } from "@/lib/email";
import { mainButton } from "@/components/ui";

const quietLink = "self-start text-brand underline underline-offset-4 disabled:opacity-50";

type State =
  | { status: "idle" | "sending" | "sent" | "reset-sent" }
  | { status: "pending"; email: string }
  | { status: "error"; message: string };

export function LoginForm({ linkError = false, next }: { linkError?: boolean; next?: string }) {
  const [state, setState] = useState<State>(
    linkError
      ? { status: "error", message: "That link didn't work or has expired. Please ask for a new one." }
      : { status: "idle" },
  );
  // Password first; an emailed link is the backup (and what an expired link asks for again).
  const [mode, setMode] = useState<"link" | "password">(linkError ? "link" : "password");
  const [email, setEmail] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    if (!isValidEmail(email)) {
      setState({ status: "error", message: INVALID_EMAIL });
      return;
    }
    setState({ status: "sending" });
    if (mode === "password") {
      try {
        const result = await signInWithPassword(formData);
        if (result.ok) window.location.assign(next ?? "/app");
        else setState({ status: "error", message: result.error });
      } catch {
        setState({ status: "error", message: "We couldn't sign you in. Please try again in a minute." });
      }
      return;
    }
    try {
      const result = await sendSignInLink(formData);
      if (!result.ok) setState({ status: "error", message: result.error });
      else if (result.pending) setState({ status: "pending", email: email.toLowerCase() });
      else setState({ status: "sent" });
    } catch {
      setState({ status: "error", message: "We couldn't send the link. Please try again in a minute." });
    }
  }

  async function onForgot() {
    if (!isValidEmail(email.trim())) {
      setState({ status: "error", message: "Enter your email above, then choose \u201cForgot your password?\u201d" });
      return;
    }
    setState({ status: "sending" });
    const result = await resetPassword(email);
    setState(result.ok ? { status: "reset-sent" } : { status: "error", message: result.error });
  }

  if (state.status === "pending") return <RequestReceived email={state.email} />;

  if (state.status === "reset-sent") {
    return (
      <p role="status" className="rounded-xl bg-sand p-5 text-lg">
        If that email has an account, a link to choose a new password is on its way.
      </p>
    );
  }

  if (state.status === "sent") {
    return (
      <p role="status" className="rounded-xl bg-sand p-5 text-lg">
        Check your email for your sign-in link.
      </p>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {next && <input type="hidden" name="next" value={next} />}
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
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aria-invalid={state.status === "error" ? true : undefined}
        aria-describedby={state.status === "error" ? "email-error" : undefined}
        className="min-h-12 rounded-xl border-2 border-sand bg-white px-4 text-lg"
      />
      {mode === "password" && (
        <>
          <label htmlFor="password" className="text-lg font-semibold">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="min-h-12 rounded-xl border-2 border-sand bg-white px-4 text-lg"
          />
        </>
      )}
      {state.status === "error" && (
        <p id="email-error" role="alert" className="text-lg text-red-800">
          {state.message}
        </p>
      )}
      <button type="submit" disabled={state.status === "sending"} className={mainButton}>
        {mode === "password" ? "Sign in" : "Email me a sign-in link"}
      </button>
      {mode === "password" ? (
        <>
          <button type="button" onClick={onForgot} disabled={state.status === "sending"} className={quietLink}>
            Forgot your password?
          </button>
          <button type="button" onClick={() => { setMode("link"); setState({ status: "idle" }); }} className={quietLink}>
            Email me a sign-in link instead
          </button>
        </>
      ) : (
        <button type="button" onClick={() => { setMode("password"); setState({ status: "idle" }); }} className={quietLink}>
          Sign in with a password instead
        </button>
      )}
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
