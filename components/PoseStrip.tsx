import { PoseFigure } from "@/components/PoseFigure";

/** A sequence as a row of stick figures with their names, scrolling sideways on small screens. */
export function PoseStrip({ poses, label }: { poses: string[]; label: string }) {
  return (
    <ol aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
      {poses.map((p, i) => (
        <li key={`${p}-${i}`} className="flex w-24 shrink-0 flex-col items-center gap-1 rounded-xl bg-white p-2 text-center ring-1 ring-sand-light">
          <span className="text-xs text-ink/50">{i + 1}</span>
          <span className="flex h-16 items-end">
            <PoseFigure name={p} size={72} />
          </span>
          <span className="text-xs leading-tight">{p.replace(/\s*\(.*\)\s*$/, "")}</span>
        </li>
      ))}
    </ol>
  );
}
