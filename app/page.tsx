import Link from "next/link";
import { mainButton, secondaryButton } from "@/components/ui";
import { Wordmark } from "@/components/Wordmark";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-center justify-center gap-8 px-5 text-center">
      <h1 className="flex justify-center">
        <Wordmark size="lg" />
      </h1>
      <p className="text-xl font-light">Deepen your practice. Expand your impact. Elevate your community.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/login" className={mainButton}>
          Log in
        </Link>
        <Link href="/register" className={secondaryButton}>
          Register for a free account
        </Link>
      </div>
      <Link href="/cue-coach" className="font-medium text-brand underline underline-offset-4">
        New: Cue Coach for yoga teachers. Practice your cues out loud.
      </Link>
      <p className="flex gap-4 text-sm text-ink/60">
        <Link href="/privacy" className="underline underline-offset-4">
          Privacy Policy
        </Link>
        <Link href="/terms" className="underline underline-offset-4">
          Terms
        </Link>
      </p>
    </main>
  );
}
