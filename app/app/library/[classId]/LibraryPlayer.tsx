"use client";

import { useEffect, useRef, useState } from "react";
import { logLibraryPractice } from "@/app/app/library/actions";
import { secondsToCount } from "@/lib/streaks";

type YTPlayer = { getPlayerState(): number; getDuration(): number; destroy(): void };
type YTNamespace = { Player: new (el: HTMLIFrameElement, opts: { events?: Record<string, (e: { data: number }) => void> }) => YTPlayer };
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const PLAYING = 1;

/** Load YouTube's player API once; resolves when it's ready. */
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return new Promise((resolve) => {
    const before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      before?.();
      if (window.YT) resolve(window.YT);
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      document.head.appendChild(s);
    }
  });
}

/**
 * The class video. Once it has played for 10 minutes (or most of a shorter class) it counts toward the
 * practice streak, once a day per class. Pausing doesn't count; only time actually playing does.
 */
export function LibraryPlayer({ classId, embed, title, durationMinutes }: { classId: string; embed: string; title: string; durationMinutes: number | null }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [counted, setCounted] = useState(false);

  useEffect(() => {
    let player: YTPlayer | null = null;
    let played = 0;
    let done = false;
    let stopped = false;
    const timer = setInterval(() => {
      if (done || !player) return;
      try {
        if (player.getPlayerState() !== PLAYING) return;
      } catch {
        return;
      }
      played += 1;
      const length = player.getDuration?.() || (durationMinutes ? durationMinutes * 60 : null);
      if (played >= secondsToCount(length)) {
        done = true;
        logLibraryPractice(classId, Math.max(1, Math.round(played / 60))).then((r) => {
          if (r.ok && !stopped) setCounted(true);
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
  }, [classId, durationMinutes]);

  const src = `${embed}${embed.includes("?") ? "&" : "?"}enablejsapi=1`;
  return (
    <div className="flex flex-col gap-2">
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
      <p role="status" className="text-sm text-teal">
        {counted ? "Counted toward your practice streak." : ""}
      </p>
    </div>
  );
}
