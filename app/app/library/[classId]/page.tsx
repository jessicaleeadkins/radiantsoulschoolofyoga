import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { toEmbedUrl } from "@/lib/embeds";
import { lengthLabel } from "@/components/ClassCard";

export default async function LibraryClassPage({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = await params;
  await requireProfile();
  const supabase = await createServerClient();
  const { data: c } = await supabase
    .from("library_classes")
    .select("id, title, url, description, duration_minutes, style")
    .eq("id", classId)
    .maybeSingle();
  if (!c) notFound();
  const embed = toEmbedUrl("youtube", c.url);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/app/library" className="text-brand underline-offset-4 hover:underline">
        ← Class library
      </Link>
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-accent">
          {[c.style, lengthLabel(c.duration_minutes)].filter(Boolean).join(" · ") || "Class"}
        </p>
        <h1 className="text-2xl font-medium text-brand">{c.title}</h1>
      </div>
      {embed && (
        <div className="relative w-full overflow-hidden rounded-2xl bg-ink/5" style={{ paddingTop: "56.25%" }}>
          <iframe
            src={embed}
            title={c.title}
            className="absolute inset-0 h-full w-full border-0"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}
      {c.description && <p className="whitespace-pre-wrap">{c.description}</p>}
      <p className="text-ink/70">Move at your own pace. Every shape is an invitation, and rest is always an option.</p>
    </div>
  );
}
