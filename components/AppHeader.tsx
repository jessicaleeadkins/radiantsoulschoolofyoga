"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/Wordmark";
import { Icon } from "@/components/Icon";
import { badgeFor, tabActive, tabsFor, teachTabs } from "@/lib/nav";
import { loadBadges } from "@/app/app/_actions/badges";

/**
 * Slim top bar everywhere. On phones the main places sit in a bottom tab bar, one tap away;
 * on wider screens they sit in the top bar.
 */
export function AppHeader({
  showTeach,
  role,
  sections,
  badges: initialBadges = {},
}: {
  showTeach: boolean;
  role: string;
  /** What this person's role sees (Teach → People → Roles). */
  sections: string[];
  badges?: Record<string, number>;
}) {
  const pathname = usePathname() ?? "/app";
  const inTeach = pathname.startsWith("/teach");
  // Teach mode gets its own tabs, in the same places as the student app's.
  const tabs = inTeach && showTeach ? teachTabs(role, sections) : tabsFor(sections);
  // Light up the tapped tab straight away, before the next page has loaded.
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  useEffect(() => setPendingHref(null), [pathname]);
  // Visiting a tab clears its number on the server; ask again after each page change.
  const [badges, setBadges] = useState(initialBadges);
  const counted = !pathname.startsWith("/teach") && Object.keys(initialBadges).length > 0;
  useEffect(() => {
    if (!counted) return;
    let live = true;
    loadBadges()
      .then((b) => live && setBadges(b))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [pathname, counted]);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-sand-light bg-cream/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-5 py-3">
          <Link href="/app" aria-label="Home">
            <Wordmark />
          </Link>
          <nav aria-label={inTeach ? "Teaching" : "Main"} className="hidden items-center gap-1 sm:flex">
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
                  <Badge value={badgeFor(t.href, badges, pathname)} />
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-3 text-sm text-brand">
            {showTeach && (
              <Link
                href={inTeach ? "/app" : "/teach"}
                className="rounded-full border border-sand px-3 py-1.5 hover:border-brand"
              >
                {inTeach ? "Student view" : "Teach"}
              </Link>
            )}
            <Link href="/app/settings" className="underline-offset-4 hover:underline" aria-current={pathname === "/app/settings" ? "page" : undefined}>
              Settings
            </Link>
          </div>
        </div>
      </header>

      {/* Lifted clear of the iPhone home indicator and Safari's bottom edge, where a tap only brings back the toolbar. */}
      <nav
        aria-label={inTeach ? "Teaching" : "Main"}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-sand-light bg-white pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:hidden"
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
                    <Badge value={badgeFor(t.href, badges, pathname)} floating />
                  </span>
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

/** A small count on a tab; screen readers hear it as "N new". */
function Badge({ value, floating = false }: { value: string | null; floating?: boolean }) {
  if (!value) return null;
  return (
    <span
      className={`inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[0.7rem] font-semibold leading-5 text-white ${floating ? "absolute -right-3 -top-1.5" : ""}`}
    >
      {value}
      <span className="sr-only"> new</span>
    </span>
  );
}
