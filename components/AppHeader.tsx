"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/Wordmark";
import { Icon } from "@/components/Icon";
import { NotificationBell } from "@/components/NotificationBell";
import { ViewAsStrip } from "@/components/ViewAsStrip";
import type { ViewAs } from "@/lib/view-as";
import { moreFor, tabActive, tabsFor, teachMore, teachTabs, type Tab } from "@/lib/nav";

/**
 * Slim top bar everywhere. On phones the main places sit in a bottom tab bar, one tap away;
 * on wider screens they sit in the top bar.
 */
export function AppHeader({
  showTeach,
  role,
  sections,
  unread = 0,
  messages = 0,
  menu = null,
  teachMenu = null,
  viewing = null,
}: {
  showTeach: boolean;
  role: string;
  /** What this person's role sees (Teach → People → Roles). */
  sections: string[];
  /** Unread notifications for the bell. */
  unread?: number;
  /** Conversations with a new message. */
  messages?: number;
  /** This person's own menu (Settings → Your menu), or null for the usual one. */
  menu?: string[] | null;
  teachMenu?: string[] | null;
  /** Set while a teacher is viewing as this person. */
  viewing?: ViewAs | null;
}) {
  const pathname = usePathname() ?? "/app";
  const inTeach = pathname.startsWith("/teach");
  // Teach mode gets its own tabs, in the same places as the student app's.
  const teaching = inTeach && showTeach;
  const tabs = teaching ? teachTabs(role, sections, teachMenu) : tabsFor(sections, menu);
  // Places left out of the menu stay one tap away under More.
  const more = teaching ? teachMore(role, sections, teachMenu) : moreFor(sections, menu);
  // Light up the tapped tab straight away, before the next page has loaded.
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  useEffect(() => setPendingHref(null), [pathname]);

  return (
    <>
      <header className="sticky top-0 z-20 print:hidden border-b border-sand-light bg-cream/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        {viewing && <ViewAsStrip viewing={viewing} />}
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-5 py-3">
          <Link href="/app" aria-label="Home">
            <Wordmark />
          </Link>
          <nav aria-label={inTeach ? "Teaching" : "Main"} data-tour="menu-top" className="hidden items-center gap-1 sm:flex">
            {tabs.map((t) => {
              const on = tabActive(pathname, t);
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={on ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm ${on ? "bg-brand text-white" : "text-brand hover:bg-sand-light"}`}
                >
                  {t.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-2 text-sm text-brand sm:gap-3">
            <Link
              href="/app/messages"
              aria-label={messages ? `Messages, ${messages} new` : "Messages"}
              aria-current={pathname.startsWith("/app/messages") ? "page" : undefined}
              className="relative flex h-10 w-10 items-center justify-center rounded-full text-brand hover:bg-sand-light"
            >
              <Icon name="mail" className="h-6 w-6" />
              {messages > 0 && (
                <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[0.7rem] font-semibold leading-5 text-white">
                  {messages > 99 ? "99+" : messages}
                </span>
              )}
            </Link>
            <span data-tour="bell" className="inline-flex">
              <NotificationBell initialUnread={unread} />
            </span>
            {showTeach && (
              <Link
                href={inTeach ? "/app" : "/teach"}
                className="rounded-full border border-sand px-3 py-1.5 hover:border-brand"
              >
                {inTeach ? "Student view" : "Teach"}
              </Link>
            )}
            <MoreMenu more={more} pathname={pathname} />
          </div>
        </div>
      </header>

      {/* Lifted clear of the iPhone home indicator and Safari's bottom edge, where a tap only brings back the toolbar. */}
      <nav
        aria-label={inTeach ? "Teaching" : "Main"}
        data-tour="menu"
        className="print:hidden fixed inset-x-0 bottom-0 z-30 border-t border-sand-light bg-white pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:hidden"
      >
        <ul className="mx-auto flex max-w-md justify-around">
          {tabs.map((t) => {
            const on = pendingHref ? pendingHref === t.href : tabActive(pathname, t);
            const loading = pendingHref === t.href;
            return (
              <li key={t.href} className="flex-1">
                <Link
                  href={t.href}
                  aria-current={tabActive(pathname, t) ? "page" : undefined}
                  onClick={() => {
                    if (pathname !== t.href) setPendingHref(t.href);
                  }}
                  className={`flex min-h-16 touch-manipulation flex-col items-center justify-center gap-0.5 pt-2 text-xs active:bg-sand-light ${on ? "text-brand" : "text-ink/50"}`}
                >
                  <span className="relative">
                    <Icon name={t.icon} className={`h-6 w-6 ${on ? "stroke-[2.25]" : ""} ${loading ? "animate-pulse" : ""}`} />
                  </span>
                  {t.short ?? t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

/** Settings, the guide, and any places left out of the menu. Closes on a tap outside, Escape, or a new page. */
function MoreMenu({ more, pathname }: { more: Tab[]; pathname: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const item = "flex min-h-11 items-center gap-3 rounded-xl px-3 text-ink hover:bg-sand-light";
  return (
    <div ref={box} className="relative" data-tour="more">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 hover:bg-sand-light"
      >
        <Icon name="grid" className="h-5 w-5" />
        <span>More</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-60 rounded-2xl bg-white p-2 shadow-lg ring-1 ring-sand-light">
          {more.length > 0 && (
            <ul className="mb-1 border-b border-sand-light pb-1">
              {more.map((t) => (
                <li key={t.href}>
                  <Link href={t.href} className={item}>
                    <Icon name={t.icon} className="h-5 w-5 text-brand" />
                    {t.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <ul>
            <li>
              <Link href="/app/settings" className={item} aria-current={pathname === "/app/settings" ? "page" : undefined}>
                <Icon name="settings" className="h-5 w-5 text-brand" />
                Settings
              </Link>
            </li>
            <li>
              <Link href="/app/membership" className={item} aria-current={pathname === "/app/membership" ? "page" : undefined}>
                <Icon name="heart" className="h-5 w-5 text-brand" />
                Membership
              </Link>
            </li>
            <li>
              <Link href="/app/guide" className={item}>
                <Icon name="sparkle" className="h-5 w-5 text-brand" />
                Getting started
              </Link>
            </li>
            <li>
              <Link href="/app/help" className={item}>
                <Icon name="help" className="h-5 w-5 text-brand" />
                Help
              </Link>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
