"use client";

import { useState, type FormEvent } from "react";
import { sendSignInLink } from "@/app/login/actions";
import { INVALID_EMAIL, isValidEmail } from "@/lib/email";
import { mainButton } from "@/components/ui";

type State = { status: "idle" | "sending" | "sent" } | { status: "error"; message: string };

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
      setState(result.ok ? { status: "sent" } : { status: "error", message: result.error });
    } catch {
      setState({ status: "error", message: "We couldn't send the link. Please try again in a minute." });
    }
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
        className="min-h-12 rounded-xl border-2 border-plum/40 bg-white px-4 text-lg"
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
