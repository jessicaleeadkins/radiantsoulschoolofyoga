import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";

// Sections that arrive in later plans (2: training, 4: live/library/check-in, 5: community).
const COMING: Record<string, string> = {
  training: "My Training",
  community: "Community",
  "check-in": "Book a Check-in",
  live: "Live Classes",
  library: "Library",
};

export default async function ComingSoon({ params }: { params: Promise<{ section: string }> }) {
  await requireProfile();
  const { section } = await params;
  const title = COMING[section];
  if (!title) notFound();
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-8">
      <h1 className="text-3xl font-semibold text-brand-dark">{title}</h1>
      <p>This part of the platform is on its way.</p>
      <Link href="/app" className="btn-primary">
        Back home
      </Link>
    </main>
  );
}
