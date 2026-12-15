import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { isSchoolMember } from "@/lib/community";
import { NewPostForm } from "@/app/app/community/new/NewPostForm";
import { pageTitle } from "@/components/ui";

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ space?: string }> }) {
  const profile = await requireProfile();
  const school = isSchoolMember(profile.level, profile.role);
  const { space } = await searchParams;
  return (
    <div className="flex flex-col gap-5">
      <Link href="/app/community" className="text-brand underline-offset-4 hover:underline">
        ← Community
      </Link>
      <h1 className={pageTitle}>Ask a question</h1>
      <NewPostForm school={school} space={school && space !== "everyone" ? "school" : "everyone"} />
    </div>
  );
}
