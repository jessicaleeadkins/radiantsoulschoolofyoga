import Link from "next/link";

export function TeachNav({ isAdmin }: { isAdmin: boolean }) {
  const items = [
    { href: "/teach", label: "Today" },
    { href: "/teach/review", label: "Review" },
    { href: "/teach/hours", label: "Hours" },
    { href: "/teach/content", label: "Add content" },
    { href: "/teach/library", label: "Library" },
    { href: "/teach/classes", label: "Live classes" },
    { href: "/teach/announcements", label: "Announcements" },
    ...(isAdmin ? [{ href: "/teach/users", label: "Users" }] : []),
  ];
  return (
    <nav aria-label="Teaching" className="border-b border-sand-light bg-white">
      <ul className="mx-auto flex w-full max-w-3xl gap-1 overflow-x-auto px-5 py-2 text-sm">
        {items.map((i) => (
          <li key={i.href} className="shrink-0">
            <Link href={i.href} className="block rounded-full px-3 py-1.5 text-brand hover:bg-sand-light">
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
