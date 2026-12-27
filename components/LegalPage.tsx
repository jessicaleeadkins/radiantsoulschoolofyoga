import Link from "next/link";
import { Wordmark } from "@/components/Wordmark";

/** A plain page for the privacy policy and terms. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 py-10">
      <Link href="/" aria-label="Home">
        <Wordmark />
      </Link>
      <div>
        <h1 className="text-2xl font-medium text-brand">{title}</h1>
        <p className="text-sm text-ink/60">Last updated {updated}</p>
      </div>
      <div className="flex flex-col gap-4 [&_h2]:mt-2 [&_h2]:text-lg [&_h2]:font-medium [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1">
        {children}
      </div>
      <p className="flex gap-4 border-t border-sand-light pt-4 text-sm">
        <Link href="/privacy" className="text-brand underline underline-offset-4">
          Privacy Policy
        </Link>
        <Link href="/terms" className="text-brand underline underline-offset-4">
          Terms
        </Link>
        <Link href="/cue-coach" className="text-brand underline underline-offset-4">
          Cue Coach
        </Link>
      </p>
    </main>
  );
}
