"use client";

import { useEffect, useState, type FormEvent } from "react";
import { registerAccount } from "@/app/login/actions";
import { parseSignup, PASSWORD_MIN, STARTED_FIELD, TRAP_FIELD, type SignupField } from "@/lib/signup";
import { mainButton } from "@/components/ui";

type State = { status: "idle" | "sending" | "done" } | { status: "error"; message: string; field: SignupField | null };

const input = "min-h-12 w-full rounded-xl border-2 border-sand bg-white px-4 text-lg";
const label = "text-lg font-semibold";

/** Name, email, password and an optional phone. They're signed in as soon as it's made. */
export function RegisterForm({ next }: { next?: string }) {
  const [state, setState] = useState<State>({ status: "idle" });
  const [showPassword, setShowPassword] = useState(false);
  const [started, setStarted] = useState("");
  useEffect(() => setStarted(String(Date.now())), []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const checked = parseSignup(data);
    if (!checked.ok) return setState({ status: "error", message: checked.error, field: checked.field });
    setState({ status: "sending" });
    try {
      const result = await registerAccount(data);
      if (!result.ok) return setState({ status: "error", message: result.error, field: result.field ?? null });
      setState({ status: "done" });
      // A full load, so the new sign-in is picked up everywhere.
      window.location.assign(result.next);
    } catch {
      setState({ status: "error", message: "We couldn't make your account. Please try again in a minute.", field: null });
    }
  }

  const error = state.status === "error" ? state : null;
  const invalid = (field: SignupField) => (error?.field === field ? true : undefined);
  const busy = state.status === "sending" || state.status === "done";
  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {next && <input type="hidden" name="next" value={next} />}
      <input type="hidden" name={STARTED_FIELD} value={started} />
      {/* A trap for scripts that fill every field: hidden from people and screen readers. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={TRAP_FIELD}>Leave this empty</label>
        <input id={TRAP_FIELD} name={TRAP_FIELD} type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <label htmlFor="name" className={label}>
        Your name
      </label>
      <input
        id="name"
        name="name"
        autoComplete="name"
        required
        maxLength={120}
        aria-invalid={invalid("name")}
        aria-describedby={error ? "register-error" : undefined}
        className={input}
      />
      <label htmlFor="email" className={label}>
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        aria-invalid={invalid("email")}
        aria-describedby={error ? "register-error" : undefined}
        className={input}
      />
      <label htmlFor="password" className={label}>
        Password
      </label>
      <div className="relative">
        <input
          id="password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
          minLength={PASSWORD_MIN}
          aria-invalid={invalid("password")}
          aria-describedby={`password-hint${error ? " register-error" : ""}`}
          className={`${input} pr-20`}
        />
        <button
          type="button"
          onClick={() => setShowPassword((v) => !v)}
          aria-pressed={showPassword}
          className="absolute inset-y-0 right-0 min-w-16 px-4 text-brand underline underline-offset-4"
        >
          {showPassword ? "Hide" : "Show"}
        </button>
      </div>
      <p id="password-hint" className="-mt-2 text-ink/70">
        At least {PASSWORD_MIN} characters.
      </p>
      <label htmlFor="phone" className={label}>
        Phone <span className="font-normal text-ink/70">(optional)</span>
      </label>
      <input
        id="phone"
        name="phone"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        aria-invalid={invalid("phone")}
        aria-describedby={`phone-hint${error ? " register-error" : ""}`}
        className={input}
      />
      <p id="phone-hint" className="-mt-2 text-ink/70">
        Only the school&rsquo;s teachers see it.
      </p>
      {error && (
        <p id="register-error" role="alert" className="text-lg text-red-800">
          {error.message}
        </p>
      )}
      <button type="submit" disabled={busy} className={mainButton}>
        {state.status === "done" ? "Opening your account…" : state.status === "sending" ? "Making your account…" : "Create account"}
      </button>
    </form>
  );
}
