import Link from "next/link";

export function AppHeader({ showTeach }: { showTeach: boolean }) {
  return (
    <header className="border-b border-sand bg-white">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 px-5 py-3">
        <Link href="/app" className="text-lg font-semibold text-plum">
          Radiant Soul
        </Link>
        <nav aria-label="Account" className="flex items-center gap-4">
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
