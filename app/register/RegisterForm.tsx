"use client";

import { useState, type FormEvent } from "react";
import { registerAccount } from "@/app/login/actions";
import { INVALID_EMAIL, isValidEmail } from "@/lib/email";
import { mainButton } from "@/components/ui";

type State = { status: "idle" | "sending" | "sent" } | { status: "error"; message: string; field: "name" | "email" | null };

const input = "min-h-12 rounded-xl border-2 border-sand bg-white px-4 text-lg";

export function RegisterForm({ next }: { next?: string }) {
  const [state, setState] = useState<State>({ status: "idle" });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (!String(data.get("name") ?? "").trim()) return setState({ status: "error", message: "Please add your name.", field: "name" });
    if (!isValidEmail(String(data.get("email") ?? "").trim())) return setState({ status: "error", message: INVALID_EMAIL, field: "email" });
    setState({ status: "sending" });
    try {
      const result = await registerAccount(data);
      setState(result.ok ? { status: "sent" } : { status: "error", message: result.error, field: null });
    } catch {
      setState({ status: "error", message: "We couldn't make your account. Please try again in a minute.", field: null });
    }
  }

  if (state.status === "sent") {
    return (
      <p role="status" className="rounded-xl bg-sand p-5 text-lg">
        Welcome! Check your email for your sign-in link.
      </p>
    );
  }

  const error = state.status === "error" ? state : null;
  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {next && <input type="hidden" name="next" value={next} />}
      <label htmlFor="name" className="text-lg font-semibold">
        Your name
      </label>
      <input
        id="name"
        name="name"
        autoComplete="name"
        required
        maxLength={120}
        aria-invalid={error?.field === "name" ? true : undefined}
        aria-describedby={error ? "register-error" : undefined}
        className={input}
      />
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
        aria-invalid={error?.field === "email" ? true : undefined}
        aria-describedby={error ? "register-error" : undefined}
        className={input}
      />
      {error && (
        <p id="register-error" role="alert" className="text-lg text-red-800">
          {error.message}
        </p>
      )}
      <button type="submit" disabled={state.status === "sending"} className={mainButton}>
        {state.status === "sending" ? "Making your account…" : "Register"}
      </button>
    </form>
  );
}
