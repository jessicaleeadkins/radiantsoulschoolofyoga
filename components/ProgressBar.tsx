export function ProgressBar({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="h-2 w-full overflow-hidden rounded-full bg-sand-light"
      >
        <div className={`h-full rounded-full ${pct === 100 ? "bg-teal" : "bg-accent"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
