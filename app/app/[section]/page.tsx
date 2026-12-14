import Link from "next/link";
import { notFound } from "next/navigation";
import { mainButton } from "@/components/ui";

// Sections that arrive in later plans. Each shows a short note until then.
const SECTIONS: Record<string, string> = {
  training: "My Training",
  community: "Community",
  "check-in": "Book a Check-in",
  classes: "Live Classes",
  library: "Library",
};

export default async function ComingSoon({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const title = SECTIONS[section];
  if (!title) notFound();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold text-plum">{title}</h1>
      <p>This part of the platform is on its way. We&rsquo;ll let you know when it opens.</p>
      <Link href="/app" className={mainButton}>
        Back to home
      </Link>
    </div>
  );
}
