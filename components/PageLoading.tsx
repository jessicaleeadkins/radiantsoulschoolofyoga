/** Shown the moment someone taps through to a page, while it loads. */
export function PageLoading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">Loading</span>
      <div className="h-7 w-40 animate-pulse rounded-lg bg-sand-light" />
      <div className="h-24 animate-pulse rounded-2xl bg-white ring-1 ring-sand-light" />
      <div className="h-24 animate-pulse rounded-2xl bg-white ring-1 ring-sand-light" />
      <div className="h-24 animate-pulse rounded-2xl bg-white ring-1 ring-sand-light" />
    </div>
  );
}
