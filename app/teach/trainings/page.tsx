import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { getTrainings } from "@/lib/trainings-data";
import { TrainingsManager } from "./TrainingsManager";
import { muted, pageTitle } from "@/components/ui";

export const metadata = { title: "Trainings" };

/** Every training the school runs: the teacher trainings, CE credit courses and more. Admins add and change them. */
export default async function TrainingsPage() {
  const me = await requireStaff();
  const trainings = await getTrainings();
  return (
    <div className="flex flex-col gap-6">
      <Link href="/teach/content" className="text-brand underline-offset-4 hover:underline">
        ← Curriculum
      </Link>
      <div>
        <h1 className={pageTitle}>Trainings</h1>
        <p className={muted}>
          Each training has its own modules, recordings, readings and groups in Curriculum. Add one here (a CE credit course, say), then build its
          modules.
          {me.role === "admin" ? "" : " Only admins can add or change trainings."}
        </p>
      </div>
      <TrainingsManager trainings={trainings} canEdit={me.role === "admin"} />
    </div>
  );
}
