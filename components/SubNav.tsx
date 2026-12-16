import Link from "next/link";

/** Two or three sibling pages inside one tab, as a pill switch at the top of the page. */
export function SubNav({ label, items, current }: { label: string; items: { href: string; label: string }[]; current: string }) {
  return (
    <nav aria-label={label} className="-mx-1 mb-3 overflow-x-auto px-1">
      <ul className="inline-flex gap-1 whitespace-nowrap rounded-full bg-sand-light p-1 text-sm">
        {items.map((i) => {
          const on = i.href === current;
          return (
            <li key={i.href}>
              <Link
                href={i.href}
                aria-current={on ? "page" : undefined}
                className={`block min-h-10 rounded-full px-4 py-2 ${on ? "bg-white font-medium text-brand shadow-sm" : "text-ink/70 hover:text-brand"}`}
              >
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export const REVIEW_PAGES = [
  { href: "/teach/review", label: "Work" },
  { href: "/teach/hours", label: "Hours" },
  { href: "/teach/coach", label: "Cue Coach" },
  { href: "/teach/coach/challenges", label: "Challenges" },
];
export const COACH_PAGES = [
  { href: "/app/coach", label: "Practice" },
  { href: "/app/coach/challenges", label: "Challenges" },
  { href: "/app/coach/sanskrit", label: "Sanskrit" },
];
export const CLASS_PAGES = [
  { href: "/teach/classes", label: "Live classes" },
  { href: "/teach/library", label: "Library" },
];
