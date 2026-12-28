/** The monthly membership's name everywhere people see it. */
export const MEMBERSHIP_NAME = "Unlimited Online Streaming Membership";

/** What it includes, in a line. */
export const MEMBERSHIP_INCLUDES = "every live class free, plus the full video library";

/** How billing works, said before anyone pays. */
export function billingLine(monthly: string, yearly: string | null = null): string {
  const price = yearly ? `${monthly} every month, or ${yearly} every year` : `${monthly} every month`;
  return `Renews automatically: your card is charged ${price}, until you cancel. Cancel any time in Settings and keep your access until the end of the time you've paid for.`;
}

/** What a member sees about their next payment. Someone who has cancelled sees it too, so it covers both. */
export function renewalLine(what: string, date: string): string {
  return `Your ${what} is paid through ${date}. It renews automatically then, unless you've cancelled.`;
}

/** What the Manage button opens. */
export const MANAGE_LINE = "Change your card, see your receipts, or cancel any time.";
