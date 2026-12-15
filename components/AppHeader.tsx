import Link from "next/link";
import { Wordmark } from "@/components/Wordmark";

export function AppHeader({ showTeach }: { showTeach: boolean }) {
  return (
    <header className="border-b-4 border-accent bg-white">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 px-5 py-3">
        <Link href="/app" aria-label="Home">
          <Wordmark />
        </Link>
        <nav aria-label="Account" className="flex items-center gap-5 text-brand">
          <Link href="/app" className="underline-offset-4 hover:underline">
            Home
          </Link>
          <Link href="/app/classes" className="underline-offset-4 hover:underline">
            Live classes
          </Link>
          <Link href="/app/library" className="underline-offset-4 hover:underline">
            Library
          </Link>
          {showTeach && (
            <Link href="/teach" className="underline-offset-4 hover:underline">
              Teach
            </Link>
          )}
          <form action="/auth/signout" method="post">
            <button type="submit" className="underline-offset-4 hover:underline">
              Sign out
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
