// Where to go after an emailed sign-in link: a page inside the app, remembered in a short-lived cookie.
export const NEXT_COOKIE = "rs_next";

/** Accounts made from the Cue Coach page open in the Coach; everyone else on Home. */
export function landingFor(metadata: Record<string, unknown> | null | undefined): string {
  return metadata?.signup_for === "cue-coach" ? "/app/coach" : "/app";
}

/** Only pages inside /app, with plain characters: anything else goes to Home. */
export function safeNext(value: string | null | undefined): string {
  if (!value || !/^\/app(\/[A-Za-z0-9/_-]*)?$/.test(value) || value.includes("//")) return "/app";
  return value;
}
