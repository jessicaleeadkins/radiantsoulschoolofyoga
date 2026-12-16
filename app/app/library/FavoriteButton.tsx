"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/Icon";
import { setFavorite } from "./actions";

/** A heart on a library class: tap to keep it in your favorites. */
export function FavoriteButton({ classId, title, initial }: { classId: string; title: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remove ${title} from favorites` : `Add ${title} to favorites`}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const next = !on;
          setOn(next);
          const r = await setFavorite(classId, next);
          if (!r.ok) setOn(!next);
        })
      }
      className={`absolute right-2 top-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 ${on ? "text-accent" : "text-ink/60"}`}
    >
      <Icon name="heart" className={`h-5 w-5 ${on ? "fill-current" : ""}`} />
    </button>
  );
}
