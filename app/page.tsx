import Link from "next/link";
import { mainButton } from "@/components/ui";
import { Wordmark } from "@/components/Wordmark";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-center justify-center gap-8 px-5 text-center">
      <div className="h-2 w-24 rounded-full bg-accent" aria-hidden="true" />
      <h1 className="flex justify-center">
        <Wordmark size="lg" />
      </h1>
      <p className="text-xl font-light">Deepen your practice. Expand your impact. Elevate your community.</p>
      <Link href="/login" className={mainButton}>
        Log in
      </Link>
    </main>
  );
}
