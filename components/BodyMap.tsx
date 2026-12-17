"use client";

import { useRef, type MouseEvent } from "react";
import { figureFor, regionPoints, type Point } from "@/lib/poses";
import { regionLabel } from "@/lib/assists";

const path = (pts: Point[]) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");

/**
 * A pose's figure with the places hands can go. Tap near a part of the body to choose it (the list beside it
 * does the same, for keyboards and screen readers). In a result, shows the key's places and theirs.
 */
export function BodyMap({
  poseKey,
  chosen,
  answer,
  onToggle,
  width = 300,
}: {
  poseKey: string;
  /** Places they chose. */
  chosen: string[];
  /** The key's places, shown after they answer. */
  answer?: string[];
  onToggle?: (region: string) => void;
  width?: number;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const f = figureFor(poseKey);
  const points = regionPoints(poseKey);
  if (!f || !points) return null;
  const [x, y, w, h] = f.box;
  const [pelvis, ctrl, neck] = f.spine;

  function onClick(e: MouseEvent<SVGSVGElement>) {
    if (!onToggle || !svgRef.current) return;
    const m = svgRef.current.getScreenCTM();
    if (!m) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    let best: string | null = null;
    let bestD = 9;
    for (const [k, [px, py]] of Object.entries(points!)) {
      const d = Math.hypot(px - pt.x, py - pt.y);
      if (d < bestD) {
        best = k;
        bestD = d;
      }
    }
    if (best) onToggle(best);
  }

  return (
    <svg
      ref={svgRef}
      viewBox={`${x} ${y} ${w} ${h}`}
      width={width}
      height={(width * h) / w}
      className={`max-w-full ${onToggle ? "cursor-pointer" : ""}`}
      onClick={onClick}
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1={x + 2} x2={x + w - 2} y1={f.floor} y2={f.floor} stroke="var(--color-sand)" strokeWidth={1} />
      <g stroke="var(--color-brand)" strokeWidth={2.4}>
        {f.far.map((l, i) => (
          <path key={`f${i}`} d={path(l)} strokeOpacity={0.3} />
        ))}
        <path d={`M${pelvis[0]} ${pelvis[1]} Q${ctrl[0]} ${ctrl[1]} ${neck[0]} ${neck[1]}`} strokeWidth={2.8} />
        <line x1={neck[0]} y1={neck[1]} x2={f.head[0]} y2={f.head[1]} />
        {f.near.map((l, i) => (
          <path key={`n${i}`} d={path(l)} />
        ))}
      </g>
      <circle cx={f.head[0]} cy={f.head[1]} r={f.headR} fill="var(--color-brand)" />
      {Object.entries(points).map(([k, [px, py]]) => {
        const mine = chosen.includes(k);
        const right = answer?.includes(k);
        if (answer && !mine && !right) return null;
        return (
          <g key={k}>
            {right && <circle cx={px} cy={py} r={3.6} stroke="var(--color-teal)" strokeWidth={1.1} fill="var(--color-teal)" fillOpacity={0.2} />}
            <circle
              cx={px}
              cy={py}
              r={mine ? 2.3 : 1.3}
              fill={mine ? (answer && !right ? "#b45309" : "var(--color-accent)") : "var(--color-sand)"}
              stroke="white"
              strokeWidth={0.5}
            >
              <title>{regionLabel(k)}</title>
            </circle>
          </g>
        );
      })}
    </svg>
  );
}
