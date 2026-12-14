import { requireProfile } from "@/lib/auth";
import { todayInSchoolTz } from "@/lib/practice";
import LogPracticeForm from "./LogPracticeForm";
import { logPractice } from "./actions";

export default async function LogPracticePage() {
  await requireProfile();
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-8">
      <h1 className="text-3xl font-semibold text-brand-dark">Log practice</h1>
      <p>A teacher confirms each entry before it counts toward your hours.</p>
      <LogPracticeForm today={todayInSchoolTz(new Date())} action={logPractice} />
    </main>
  );
}
