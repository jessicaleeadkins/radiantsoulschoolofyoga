"use client";

import { useState } from "react";
import { parseEmail } from "@/lib/routes";
import type { SignInResult } from "./actions";

type Props = { action: (formData: FormData) => Promise<SignInResult> };

export default function LoginForm({ action }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = parseEmail(formData.get("email"));
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    setSending(true);
    try {
      const result = await action(formData);
      if (result.ok) setSent(true);
      else setError(result.error);
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <p role="status" className="rounded-xl bg-brand-light p-4 text-lg">
        Check your email for your sign-in link.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <label htmlFor="email" className="text-lg font-medium">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        className="field"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "email-error" : undefined}
      />
      {error && (
        <p id="email-error" role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary" disabled={sending}>
        Email me a sign-in link
      </button>
    </form>
  );
}
