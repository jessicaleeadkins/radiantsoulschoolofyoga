import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { poseFor } from "@/components/PoseFigure";
import { AssistPractice } from "@/app/app/coach/assists/[id]/AssistPractice";
import { pageTitle } from "@/components/ui";

export const metadata = { title: "Hands-on assist" };

export default async function AssistScenarioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireProfile();
  const supabase = await createServerClient();
  const { data: allowed } = await supabase.rpc("can_practice_assists");
  if (!allowed) redirect("/app/coach");
  const { data: list } = await supabase.rpc("assist_practice_list");
  const scenario = (list ?? []).find((s) => s.id === id);
  if (!scenario) notFound();

  return (
    <div className="flex flex-col gap-5">
      <Link href="/app/coach/assists" className="self-start text-sm text-brand underline underline-offset-4">
        ← Hands-on assists
      </Link>
      <div>
        <p className="text-sm font-medium text-ink/60">{scenario.pose}</p>
        <h1 className={pageTitle}>{scenario.title}</h1>
      </div>
      <AssistPractice scenario={scenario} poseKey={poseFor(scenario.pose)} />
    </div>
  );
}
