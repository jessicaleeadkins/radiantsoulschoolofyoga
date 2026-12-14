import { requireProfile } from "@/lib/auth";
import { todayInSchoolTz } from "@/lib/practice";
import { LogPracticeForm } from "@/app/app/log/LogPracticeForm";
import { mainButton } from "@/components/ui";
import Link from "next/link";

export default async function LogPracticePage() {
  const profile = await requireProfile();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold text-brand">Log practice</h1>
      {profile.program ? (
        <LogPracticeForm today={todayInSchoolTz(new Date())} />
      ) : (
        <>
          <p>Practice logs count toward a training program. Once a teacher adds you to one, you can log here.</p>
          <Link href="/app" className={mainButton}>
            Back to home
          </Link>
        </>
      )}
    </div>
  );
}
