import { POSES } from "@/lib/coach";
import { figureFor, matchPose, type Point } from "@/lib/poses";

const path = (pts: Point[]) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");

/** The pose a name refers to, for callers that need to know whether a figure exists. */
export function poseFor(name: string): string | null {
  return matchPose(name, POSES);
}

/**
 * A stick figure of a pose, from its name as written ("Down Dog", "Warrior II (Virabhadrasana II)").
 * Draws nothing when the name isn't a pose it knows. Decorative unless given a label.
 */
export function PoseFigure({
  name,
  poseKey,
  size = 72,
  label,
  className = "",
}: {
  name?: string;
  poseKey?: string | null;
  size?: number;
  /** Spoken name for screen readers. Without it the figure is hidden from them (the name is shown as text nearby). */
  label?: string;
  className?: string;
}) {
  const key = poseKey ?? (name ? poseFor(name) : null);
  const f = key ? figureFor(key) : null;
  if (!f) return null;
  const [x, y, w, h] = f.box;
  const [pelvis, ctrl, neck] = f.spine;
  return (
    <svg
      viewBox={`${x} ${y} ${w} ${h}`}
      width={size}
      height={(size * h) / w}
      className={`shrink-0 ${className}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1={x + 2} x2={x + w - 2} y1={f.floor} y2={f.floor} stroke="var(--color-sand)" strokeWidth={1.5} />
      <g stroke="var(--color-brand)" strokeWidth={3}>
        {f.far.map((l, i) => (
          <path key={`f${i}`} d={path(l)} strokeOpacity={0.4} />
        ))}
        {f.chair?.map((l, i) => (
          <path key={`c${i}`} d={path(l)} stroke="var(--color-accent)" strokeWidth={2} />
        ))}
        <path d={`M${pelvis[0]} ${pelvis[1]} Q${ctrl[0]} ${ctrl[1]} ${neck[0]} ${neck[1]}`} strokeWidth={3.4} />
        <line x1={neck[0]} y1={neck[1]} x2={f.head[0]} y2={f.head[1]} />
        {f.near.map((l, i) => (
          <path key={`n${i}`} d={path(l)} />
        ))}
      </g>
      <circle cx={f.head[0]} cy={f.head[1]} r={f.headR} fill="var(--color-brand)" />
    </svg>
  );
}
