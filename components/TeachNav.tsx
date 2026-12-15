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
    <nav aria-label="Teaching" className="border-b border-sand bg-sand-light">
      <ul className="mx-auto flex w-full max-w-3xl flex-wrap gap-x-5 gap-y-1 px-5 py-2">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="text-brand underline-offset-4 hover:underline">
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
