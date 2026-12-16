"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { bellLabel, iconFor, timeAgo } from "@/lib/notifications";
import {
  bellCount,
  clearAll,
  dismiss,
  loadNotifications,
  markAllRead,
  markRead,
  type BellItem,
} from "@/app/app/_actions/notifications";

/**
 * The bell, like Facebook's: a count of unread, and a list that opens under it. Opening one marks it
 * read and goes there; read ones stay, greyed, until removed with the × or "Clear all".
 */
export function NotificationBell({ initialUnread = 0 }: { initialUnread?: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const [unread, setUnread] = useState(initialUnread);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<BellItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const refreshCount = useCallback(() => {
    bellCount()
      .then(setUnread)
      .catch(() => {});
  }, []);

  // Ask again after each page change, and every minute while the page is in view.
  useEffect(refreshCount, [pathname, refreshCount]);
  useEffect(() => {
    const tick = setInterval(() => {
      if (document.visibilityState === "visible") refreshCount();
    }, 60_000);
    return () => clearInterval(tick);
  }, [refreshCount]);

  // Close on a tap outside or Escape.
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent | TouchEvent) {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  useEffect(() => setOpen(false), [pathname]);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      setError(null);
      const list = await loadNotifications().catch(() => null);
      if (list) {
        setItems(list);
        setUnread(list.filter((n) => !n.read_at).length);
      } else setError("We couldn't load your notifications.");
    }
  }

  function openItem(n: BellItem) {
    if (!n.read_at) {
      const now = new Date().toISOString();
      setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, read_at: now } : x)) ?? null);
      setUnread((u) => Math.max(0, u - 1));
      markRead(n.id).catch(() => {});
    }
    setOpen(false);
    router.push(n.href);
  }

  function remove(n: BellItem) {
    setItems((list) => list?.filter((x) => x.id !== n.id) ?? null);
    if (!n.read_at) setUnread((u) => Math.max(0, u - 1));
    dismiss(n.id).then((r) => !r.ok && setError(r.error));
  }

  function readAll() {
    const now = new Date().toISOString();
    setItems((list) => list?.map((x) => ({ ...x, read_at: x.read_at ?? now })) ?? null);
    setUnread(0);
    markAllRead().then((r) => !r.ok && setError(r.error));
  }

  function clear() {
    setItems([]);
    setUnread(0);
    clearAll().then((r) => !r.ok && setError(r.error));
  }

  const label = bellLabel(unread);
  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-brand hover:bg-sand-light"
      >
        <Icon name="bell" className="h-6 w-6" />
        {label && (
          <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[0.7rem] font-semibold leading-5 text-white">
            {label}
          </span>
        )}
      </button>

      {open && (
        <div
          ref={panel}
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-2 top-[calc(env(safe-area-inset-top)+4.25rem)] z-40 flex max-h-[75vh] flex-col overflow-hidden rounded-2xl border border-sand bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-sand-light px-4 py-3">
            <h2 className="text-lg font-medium text-brand">Notifications</h2>
            {items && items.length > 0 && (
              <div className="flex gap-3 text-sm">
                {items.some((n) => !n.read_at) && (
                  <button type="button" onClick={readAll} className="text-brand underline-offset-4 hover:underline">
                    Mark all read
                  </button>
                )}
                <button type="button" onClick={clear} className="text-ink/70 underline-offset-4 hover:underline">
                  Clear all
                </button>
              </div>
            )}
          </div>
          {error && (
            <p role="alert" className="px-4 py-2 text-sm text-red-800">
              {error}
            </p>
          )}
          <div className="overflow-y-auto">
            {items === null ? (
              <p className="px-4 py-6 text-center text-ink/60">Loading…</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-ink/70">You&rsquo;re all caught up.</p>
            ) : (
              <ul>
                {items.map((n) => (
                  <li key={n.id} className={`group flex items-start gap-1 border-b border-sand-light last:border-b-0 ${n.read_at ? "" : "bg-sand-light/60"}`}>
                    <button type="button" onClick={() => openItem(n)} className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3 text-left hover:bg-sand-light">
                      <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${n.read_at ? "bg-sand-light text-ink/50" : "bg-brand text-white"}`}>
                        <Icon name={iconFor(n.kind)} className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block ${n.read_at ? "text-ink/70" : "font-medium text-ink"}`}>{n.title}</span>
                        {n.body && <span className="block truncate text-sm text-ink/70">{n.body}</span>}
                        <span className={`block text-xs ${n.read_at ? "text-ink/50" : "font-medium text-accent"}`}>{timeAgo(n.created_at)}</span>
                      </span>
                      {!n.read_at && <span aria-label="Unread" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(n)}
                      aria-label={`Remove "${n.title}"`}
                      className="mr-2 mt-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink/50 hover:bg-sand-light hover:text-ink"
                    >
                      <Icon name="x" className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
