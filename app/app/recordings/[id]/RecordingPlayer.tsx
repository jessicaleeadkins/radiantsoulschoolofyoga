"use client";

import { useEffect, useRef, useState } from "react";
import { logRecordingWatched } from "@/app/app/recordings/actions";
import { hoursLabel, secondsToFinish } from "@/lib/recordings";

type YTPlayer = { getPlayerState(): number; getDuration(): number; destroy(): void };
type YTNamespace = { Player: new (el: HTMLIFrameElement, opts: object) => YTPlayer };

const PLAYING = 1;

function loadYouTubeApi(): Promise<YTNamespace> {
  const w = window as unknown as { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void };
  if (w.YT?.Player) return Promise.resolve(w.YT);
  return new Promise((resolve) => {
    const before = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      before?.();
      if (w.YT) resolve(w.YT);
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      document.head.appendChild(s);
    }
  });
}

/** Where this person stands with the recording's hours. */
export type HoursState = "none" | "pending" | "approved" | "rejected" | "not_counted";

const STATE_TEXT: Record<Exclude<HoursState, "none">, string> = {
  pending: "Watched. Your hours are waiting for your teacher to confirm.",
  approved: "Watched. Your teacher confirmed these hours.",
  rejected: "Watched. Your teacher didn't count these hours; check Hours for their note.",
  not_counted: "",
};

/**
 * The recording. Once 90% of it has actually played (pausing and skipping ahead don't count), its hours are
 * logged for the teacher to confirm.
 */
export function RecordingPlayer({ id, embed, title, minutes, state: initial }: { id: string; embed: string; title: string; minutes: number; state: HoursState }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<HoursState>(initial);
  const [played, setPlayed] = useState(0);
  const [needed, setNeeded] = useState(secondsToFinish(minutes));
  const [error, setError] = useState<string | null>(null);
  const counts = initial !== "not_counted";

  useEffect(() => {
    if (initial !== "none") return;
    let player: YTPlayer | null = null;
    let seconds = 0;
    let done = false;
    let stopped = false;
    const timer = setInterval(() => {
      if (done || !player) return;
      try {
        if (player.getPlayerState() !== PLAYING) return;
      } catch {
        return;
      }
      seconds += 1;
      const need = secondsToFinish(minutes, player.getDuration?.() || null);
      if (seconds % 15 === 0 || seconds >= need) {
        setPlayed(seconds);
        setNeeded(need);
      }
      if (seconds >= need) {
        done = true;
        logRecordingWatched(id).then((r) => {
          if (stopped) return;
          if (r.ok) setState(r.status === "not_counted" ? "not_counted" : "pending");
          else setError(r.error);
        });
      }
    }, 1000);
    loadYouTubeApi().then((YT) => {
      if (!stopped && frame.current) player = new YT.Player(frame.current, {});
    });
    return () => {
      stopped = true;
      clearInterval(timer);
      player?.destroy?.();
    };
  }, [id, minutes, initial]);

  const src = `${embed}${embed.includes("?") ? "&" : "?"}enablejsapi=1`;
  const pct = Math.min(100, Math.round((played / needed) * 100));
  return (
    <div className="flex flex-col gap-3">
      <div className="relative w-full overflow-hidden rounded-2xl bg-ink/5" style={{ paddingTop: "56.25%" }}>
        <iframe
          ref={frame}
          src={src}
          title={title}
          className="absolute inset-0 h-full w-full border-0"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
        />
      </div>
      {counts && state === "none" && (
        <div className="flex flex-col gap-1">
          <p className="text-sm text-ink/70">
            Watch it all the way through and {hoursLabel(minutes)} go to your teacher to confirm. Only time playing counts.
          </p>
          <div className="h-2 w-full overflow-hidden rounded-full bg-sand-light" role="progressbar" aria-label="Watched so far" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}
      <p role="status" className="text-sm font-medium text-teal">
        {state !== "none" && state !== "not_counted" ? STATE_TEXT[state] : ""}
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
