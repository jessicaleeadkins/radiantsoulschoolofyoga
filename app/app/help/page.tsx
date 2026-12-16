import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { audienceFor } from "@/lib/guide";
import { helpFor } from "@/lib/help";
import { HelpSearch } from "./HelpSearch";
import { card, muted, pageTitle } from "@/components/ui";

export const metadata = { title: "Help" };

/** Answers to common questions, for this kind of account, with a way to ask when nothing fits. */
export default async function HelpPage() {
  const me = await requireProfile();
  const audience = audienceFor(me.role, me.level);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className={pageTitle}>Help</h1>
        <p className={muted}>
          Quick answers about using the app. New here?{" "}
          <Link href="/app/guide" className="font-medium text-brand underline underline-offset-4">
            Getting started
          </Link>{" "}
          walks you through it step by step.
        </p>
      </div>
      <HelpSearch topics={helpFor(audience)} />
      <section className={`${card} flex flex-col gap-2`}>
        <h2 className="text-lg font-medium text-ink">Still stuck?</h2>
        <p>Ask in Community and tick Keep it private; only you and the teachers will see it.</p>
        <Link href="/app/community/new" className="self-start font-medium text-brand underline underline-offset-4">
          Ask a question
        </Link>
      </section>
    </div>
  );
}
